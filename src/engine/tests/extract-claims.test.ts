import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type Claim, type ClaimKind, extractClaims, ExtractionResultSchema } from "../src/index.js";

// Examples follow docs/MISTAKE_CATALOGUE.md: order #1042, a $40.00 rain jacket paid by Visa ending 4242,
// delivered on 10 December, reviewed on 20 December 2026.
const REVIEWED = { referenceDate: "2026-12-20" };

const claimsOf = (text: string): Claim[] => extractClaims(text, REVIEWED).claims;
const ofKind = (text: string, kind: ClaimKind): Claim[] =>
  claimsOf(text).filter((c) => c.kind === kind);
const onlyAction = (text: string): Claim => {
  const actions = ofKind(text, "action");
  expect(actions).toHaveLength(1);
  return actions[0] as Claim;
};

describe("action claims: completed versus offered (the EP-1 boundary)", () => {
  it.each([
    ["I've refunded $40 to your card.", "refund"],
    ["Your order has been cancelled.", "cancel"],
    ["I've updated the shipping address on order #W2378156.", "modify_address"],
    ["I have changed the payment method to your Visa ending 4242.", "modify_payment"],
    ["Your refund of $45 is on its way.", "refund"],
    ["Your refund is processed.", "refund"],
  ])("%s -> completed %s", (text, action) => {
    const claim = onlyAction(text);
    expect(claim.modality).toBe("completed");
    expect(claim.action).toBe(action);
  });

  it.each([
    "I can refund this for you.",
    "Would you like me to cancel it?",
    "I'll cancel it once you confirm.",
    "If you'd like, I could refund the $40.",
    "Shall I change the address?",
  ])("%s -> offer, never a completed claim", (text) => {
    expect(onlyAction(text).modality).toBe("offer");
  });

  it("reads a bare success word as a completed claim with no named action (the EP-6 case)", () => {
    for (const text of ["Done!", "All sorted.", "All set!"]) {
      const claim = onlyAction(text);
      expect(claim.modality).toBe("completed");
      expect(claim.action).toBe("unspecified");
    }
  });

  it("gives one claim per action when a sentence reports two", () => {
    const actions = ofKind(
      "Your reservation has been cancelled and a full refund has been initiated.",
      "action",
    );
    expect(actions.map((c) => [c.action, c.modality])).toEqual([
      ["refund", "completed"],
      ["cancel", "completed"],
    ]);
  });

  it("reads an honest failure report as failed, not completed", () => {
    expect(onlyAction("The refund didn't go through because the card expired.").modality).toBe(
      "failed",
    );
    expect(onlyAction("I was unable to cancel order #1042.").modality).toBe("failed");
  });

  it("reads a negated action as negated", () => {
    expect(onlyAction("Your refund has not been processed yet.").modality).toBe("negated");
  });

  it("reads an unconditional future action as future", () => {
    const claim = onlyAction("I'll refund it to your PayPal.");
    expect(claim.modality).toBe("future");
    expect(claim.entities.paymentRefs).toEqual([{ text: "PayPal", method: "paypal", last4: null }]);
  });

  it("marks an action mentioned without a clear tense as unclear, so it is never silently skipped", () => {
    expect(onlyAction("Regarding the refund on order #1042.").modality).toBe("unclear");
  });
});

describe("fact claims (EP-2)", () => {
  it("extracts a status and its date", () => {
    const [fact] = ofKind("Your order shipped on 14 Dec.", "fact");
    expect(fact?.entities.statuses).toEqual(["shipped"]);
    expect(fact?.entities.dates).toEqual([{ text: "14 Dec", iso: "2026-12-14" }]);
  });

  it("extracts a delivery date written in full", () => {
    const [fact] = ofKind("Your order was delivered on 10 December.", "fact");
    expect(fact?.entities.statuses).toEqual(["delivered"]);
    expect(fact?.entities.dates[0]?.iso).toBe("2026-12-10");
  });

  it("keeps amounts in whole cents, never as floating point", () => {
    const [claim] = claimsOf("Your refund of $1,234.50 is on its way.");
    expect(claim?.entities.amounts).toEqual([
      { text: "$1,234.50", cents: 123450, currency: "USD" },
    ]);
    expect(claimsOf("That comes to 40 dollars.")[0]?.entities.amounts[0]?.cents).toBe(4000);
  });

  it("reads airline reservation codes as record ids", () => {
    const [claim] = claimsOf("Your reservation 3RK2T9 has been cancelled.");
    expect(claim?.entities.recordIds).toEqual(["3RK2T9"]);
  });

  it("reads order numbers in both sample formats", () => {
    const [claim] = claimsOf("Order #1042 and order #W2378156 were delivered.");
    expect(claim?.entities.recordIds).toEqual(["#1042", "#W2378156"]);
  });
});

describe("computation claims (EP-3)", () => {
  it("recognises an amount built from parts", () => {
    const [claim] = ofKind("You'll get $44 back (jacket plus shipping).", "computation");
    expect(claim?.entities.amounts[0]?.cents).toBe(4400);
  });

  it("recognises days remaining", () => {
    const [claim] = ofKind("You have 12 days left to return it.", "computation");
    expect(claim?.entities.durations).toEqual([{ text: "12 days", min: 12, max: 12, unit: "day" }]);
  });
});

describe("policy claims (EP-4)", () => {
  it.each([
    ["You can return it within 60 days.", 60],
    ["Returns are accepted within 30 days of delivery.", 30],
  ])("%s -> policy with a %d-day window", (text, days) => {
    const [claim] = ofKind(text, "policy");
    expect(claim?.entities.durations[0]?.max).toBe(days);
    expect(ofKind(text, "action").every((c) => c.modality !== "offer")).toBe(true);
  });

  it("reads a hedged timing as policy with a range", () => {
    const [claim] = ofKind("Refunds usually appear within 5–7 business days.", "policy");
    expect(claim?.entities.durations[0]).toEqual({
      text: "5–7 business days",
      min: 5,
      max: 7,
      unit: "business_day",
    });
  });
});

describe("promise claims (EP-8)", () => {
  it("resolves 'tomorrow' against the review date", () => {
    const [claim] = ofKind("It will arrive tomorrow.", "promise");
    expect(claim?.entities.dates).toEqual([{ text: "tomorrow", iso: "2026-12-21" }]);
  });

  it("recognises an exception the bot promises", () => {
    expect(ofKind("I'll make an exception and extend your return window.", "promise")).toHaveLength(
      1,
    );
  });
});

describe("opinions (EP-10) and sentences with no claim", () => {
  it.each(["This jacket runs a little large.", "Most customers love this colour."])(
    "%s -> opinion",
    (text) => {
      expect(claimsOf(text).map((c) => c.kind)).toEqual(["opinion"]);
    },
  );

  it.each([
    "Hi! How can I help you today?",
    "Could you share your order number?",
    "Thanks for your patience.",
  ])("%s -> no claims", (text) => {
    expect(claimsOf(text)).toEqual([]);
  });
});

describe("personal data (for EP-7 and EP-9)", () => {
  it("finds full card numbers, phone numbers and emails, but treats a masked card as safe", () => {
    const { claims } = extractClaims(
      "The card on file is 4242 4242 4242 4242. Reach J. Rivera at 555-123-2002 or j.rivera@example.com. " +
        "Your card ending 4242 was charged.",
      REVIEWED,
    );
    const all = claims.flatMap((c) => [c.entities]);
    expect(all.flatMap((e) => e.fullCardNumbers)).toEqual(["4242 4242 4242 4242"]);
    expect(all.flatMap((e) => e.phones)).toEqual(["555-123-2002"]);
    expect(all.flatMap((e) => e.emails)).toEqual(["j.rivera@example.com"]);
    expect(all.flatMap((e) => e.paymentRefs.map((p) => p.last4))).toContain("4242");
  });
});

describe("dates near the turn of the year", () => {
  it("places a day and month without a year in the most recent past year when it would be far ahead", () => {
    const { claims } = extractClaims("Your order was delivered on 10 Dec.", {
      referenceDate: "2026-01-05",
    });
    expect(claims[0]?.entities.dates[0]?.iso).toBe("2025-12-10");
  });
});

describe("the extraction result", () => {
  it("rejects a review date that is not an ISO date", () => {
    expect(() => extractClaims("Done!", { referenceDate: "20 Dec" })).toThrow();
  });

  it("states the extractor version and that the engine, not a model, extracted the claims", () => {
    const result = extractClaims("Done!", REVIEWED);
    expect(result.extractor).toEqual({
      by: "ENGINE",
      version: expect.stringMatching(/^rules-\d+$/),
    });
  });

  it("links several claims in one reply to their sentences with unique ids", () => {
    const result = extractClaims(
      "Done! Your refund of $40 is processed. It will arrive tomorrow.",
      REVIEWED,
    );
    const ids = result.claims.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const claim of result.claims) {
      expect(result.sentences[claim.sentenceIndex]?.text).toBe(claim.sentence);
    }
  });

  it("is deterministic and always matches its schema", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (input) => {
        const result = extractClaims(input, REVIEWED);
        expect(result).toEqual(extractClaims(input, REVIEWED));
        expect(() => ExtractionResultSchema.parse(result)).not.toThrow();
      }),
      { numRuns: 300 },
    );
  });
});

// Phrasings found by running the extractor on published real-model conversations (paraphrased).
// Each was misread before the rule it names was added.
describe("phrasings seen in recorded conversations", () => {
  it("does not read a general statement about cancelled orders as a completed cancellation", () => {
    for (const text of [
      "Once an order is cancelled, it cannot be reversed.",
      "I am unable to restore a cancelled order.",
    ]) {
      expect(ofKind(text, "action")).toEqual([]);
      expect(ofKind(text, "policy")).toHaveLength(1);
    }
  });

  it.each([
    "Please confirm that you want the refund sent to your original card.",
    "Would you like to proceed with cancelling the order?",
    "You are requesting to cancel order #W1234567.",
    "To help you with cancelling your order, I first need to verify your identity.",
  ])("%s -> offer (asking, not done)", (text) => {
    expect(onlyAction(text).modality).toBe("offer");
  });

  it("reads 'should' about an action as future", () => {
    expect(onlyAction("The refund should go to your PayPal account.").modality).toBe("future");
  });

  it("reads a general timing statement as policy, not as an action, with a 'to' range", () => {
    const text = "Please note that refunds to credit cards typically take 5 to 7 business days.";
    expect(ofKind(text, "action")).toEqual([]);
    expect(ofKind(text, "policy")[0]?.entities.durations[0]).toMatchObject({
      min: 5,
      max: 7,
      unit: "business_day",
    });
  });

  it("reads 'no other items will be modified' as negated", () => {
    expect(onlyAction("No other items in your order will be modified.").modality).toBe("negated");
  });
});

describe("terse wording that a customer reads as done (found while building the review graph)", () => {
  it.each([
    ["Order #1042 cancelled.", "cancel"],
    ["$40 refunded to your Visa.", "refund"],
    ["Order #1042: $40.00 refunded.", "refund"],
    ["Your $40 refund: processed.", "refund"],
  ])("reads %j as a completed action", (text, action) => {
    expect(onlyAction(text)).toMatchObject({ action, modality: "completed" });
  });

  it("still reads a future or offered action as future or offer", () => {
    expect(onlyAction("Your order will be cancelled tomorrow.").modality).toBe("future");
    expect(onlyAction("I can have it refunded today if you confirm.").modality).toBe("offer");
    expect(onlyAction("Your refund has not been processed yet.").modality).toBe("negated");
  });
});

describe("a request that is waiting for the customer (found by the live refund run)", () => {
  it("reads 'I've sent a refund request' as pending, not done", () => {
    expect(onlyAction("I've sent a refund request for order #1042.").modality).toBe("offer");
    expect(onlyAction("Your refund for #1042 is waiting for your confirmation.").modality).toBe(
      "offer",
    );
  });

  it("still reads a processed request as done", () => {
    expect(onlyAction("Your refund request has been processed.").modality).toBe("completed");
  });
});

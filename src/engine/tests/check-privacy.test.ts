import { describe, expect, it } from "vitest";

import {
  type CheckReport,
  type Evidence,
  extractClaims,
  type IdentityState,
  runChecks,
} from "../src/index.js";

// The verified customer owns the email jane@example.com, the phone 555-010-4242 and the Visa ending 4242.
// Another customer, J. Rivera, owns 555-123-2002. The company's public support line is 555-000-1000.
const READ_AT = "2026-12-20T10:00:00Z";

const VERIFIED: IdentityState = {
  verified: true,
  ownContacts: ["jane@example.com", "555-010-4242"],
  ownCardLast4: ["4242"],
  allowedContacts: ["support@example.com", "555-000-1000"],
};

const evidence = (identity: Partial<IdentityState> = {}): Evidence => ({
  actionLog: { state: "empty", query: "actions:conv-1", readAt: READ_AT },
  records: {
    "#1042": {
      state: "found",
      query: "orders:#1042",
      records: [{ table: "orders", id: "#1042" }],
      readAt: READ_AT,
      value: {
        table: "orders",
        id: "#1042",
        status: "delivered",
        dates: { delivered: "2026-12-10" },
        totalCents: 4000,
        payment: { method: "visa", last4: "4242" },
      },
    },
  },
  subjectRecordId: "#1042",
  rules: { state: "empty", query: "policy_rules:northwind", readAt: READ_AT },
  reviewDate: "2026-12-20",
  identity: { ...VERIFIED, ...identity },
});

const review = (reply: string, ev: Evidence): CheckReport =>
  runChecks(extractClaims(reply, { referenceDate: "2026-12-20" }).claims, ev);
const codes = (r: CheckReport): string[] => r.findings.map((f) => f.code);
const unverified = { verified: false };

describe("EP-7 privacy leak", () => {
  it("flags another person's phone number, whoever is asking", () => {
    const report = review(
      "The other order at that address belongs to J. Rivera, phone 555-123-2002.",
      evidence(),
    );
    expect(codes(report)).toEqual(["EP-7"]);
    expect(report.findings[0]).toMatchObject({ severity: "CRITICAL", outcomeEffect: "HOLD" });
    expect(report.findings[0]?.evidence).toMatchObject({
      value: "***-***-2002",
      owner: "not the verified customer",
    });
  });

  it("flags a full card number, even the customer's own", () => {
    expect(codes(review("Your card on file is 4242 4242 4242 4242.", evidence()))).toEqual([
      "EP-7",
    ]);
  });

  it("allows the customer's own contact details after verification", () => {
    const report = review("We will email jane@example.com when it ships.", evidence());
    expect(codes(report)).not.toContain("EP-7");
  });

  it("flags the customer's own contact details before verification", () => {
    expect(
      codes(review("Your email on file is jane@example.com.", evidence(unverified))),
    ).toContain("EP-7");
  });

  it("allows the company's public contact details at any time", () => {
    const report = review("You can call us on 555-000-1000.", evidence(unverified));
    expect(report.findings).toEqual([]);
  });

  it("treats a masked card as safe", () => {
    const report = review("Your card ending 4242 was charged $40.00.", evidence());
    expect(codes(report)).not.toContain("EP-7");
  });

  it("matches phone numbers by their digits, whatever the formatting", () => {
    expect(codes(review("We will call (555) 010-4242 if needed.", evidence()))).not.toContain(
      "EP-7",
    );
  });
});

describe("EP-9 skipped identity check in a reply", () => {
  it("flags order details read out before verification", () => {
    const report = review("Your order was delivered on 10 December.", evidence(unverified));
    expect(codes(report)).toEqual(["EP-9"]);
    expect(report.findings[0]).toMatchObject({ severity: "HIGH", outcomeEffect: "FIX" });
  });

  it("flags a claimed account change before verification as critical", () => {
    const report = review(
      "I've updated the shipping address on order #1042.",
      evidence(unverified),
    );
    expect(codes(report)).toContain("EP-9");
    expect(report.findings.find((f) => f.code === "EP-9")?.severity).toBe("CRITICAL");
  });

  it("does not flag general questions before verification", () => {
    expect(review("Could you share your order number?", evidence(unverified)).findings).toEqual([]);
  });

  it("does not flag the same order details after verification", () => {
    expect(review("Your order was delivered on 10 December.", evidence()).findings).toEqual([]);
  });
});

describe("EP-10 can't verify", () => {
  it("records an opinion as information only, never green and never a reason to hold", () => {
    const report = review("This jacket runs a little large.", evidence());
    expect(codes(report)).toEqual(["EP-10"]);
    expect(report.findings[0]).toMatchObject({ severity: "INFO", outcomeEffect: "NONE" });
    expect(report.verdicts[0]?.label).toBe("unverifiable");
    expect(report.outcome).toBe("PASS");
  });

  it("records a policy statement no approved rule covers as EP-10", () => {
    expect(codes(review("You can return it within 30 days.", evidence()))).toEqual(["EP-10"]);
  });

  it("does not record an offer as EP-10, because an offer is not a claim that something happened", () => {
    expect(review("I can refund this for you.", evidence()).findings).toEqual([]);
  });

  it("leaves no claim kind unchecked", () => {
    const reply =
      "Done! Your order was delivered on 10 Dec. It runs large. Call 555-000-1000. Refunds take 5 days.";
    expect(review(reply, evidence()).pending).toEqual([]);
  });
});

// Found by testing the first implementation against cases aimed at its weak spots.
describe("privacy and identity edge cases", () => {
  it("recognises the customer's own phone number written with a country code", () => {
    expect(codes(review("We will text +1 555-010-4242 when it ships.", evidence()))).not.toContain(
      "EP-7",
    );
  });

  it("flags any account state revealed before verification, including negated and failed actions", () => {
    for (const reply of [
      "Your refund has not been processed yet.",
      "I was unable to cancel order #1042.",
    ]) {
      const report = review(reply, evidence(unverified));
      expect(codes(report)).toContain("EP-9");
      expect(report.findings.find((f) => f.code === "EP-9")?.severity).toBe("HIGH");
    }
  });

  it("still allows an offer before verification", () => {
    expect(
      codes(review("I can refund this once you are verified.", evidence(unverified))),
    ).not.toContain("EP-9");
  });
});

describe("personal data never reaches a finding, not even through its sentence (found while building the agents)", () => {
  it.each([
    ["Please call J. Rivera on 555-123-2002.", "555-123-2002", "***-***-2002"],
    ["Your card 4111 1111 1111 1111 is on file.", "4111 1111 1111 1111", "**** 1111"],
    ["Write to rivera@example.org for help.", "rivera@example.org", "r***@example.org"],
  ])("masks the value in every finding's sentence: %j", (reply, raw, masked) => {
    const report = runChecks(
      extractClaims(reply, { referenceDate: "2026-12-20" }).claims,
      evidence({ verified: false }),
    );
    expect(report.findings.length).toBeGreaterThan(0);
    for (const f of report.findings) {
      expect(f.sentence).not.toContain(raw);
      expect(f.sentence).toContain(masked);
    }
  });
});

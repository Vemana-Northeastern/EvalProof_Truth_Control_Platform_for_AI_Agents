import { describe, expect, it } from "vitest";

import {
  type ActionEntry,
  type CheckReport,
  type Evidence,
  extractClaims,
  FindingSchema,
  type Lookup,
  type RecordFacts,
  runChecks,
} from "../src/index.js";

// The sample company from docs/MISTAKE_CATALOGUE.md: order #1042, a $40.00 rain jacket paid by Visa ending 4242,
// delivered on 10 December, reviewed on 20 December 2026.
const READ_AT = "2026-12-20T10:00:00Z";
const REVIEWED = { referenceDate: "2026-12-20" };

const found = <T>(value: T, table: string, id: string): Lookup<T> => ({
  state: "found",
  query: `${table}:${id}`,
  records: [{ table, id }],
  readAt: READ_AT,
  value,
});
const empty = <T>(query: string): Lookup<T> => ({ state: "empty", query, readAt: READ_AT });
const failed = <T>(query: string): Lookup<T> => ({
  state: "error",
  query,
  kind: "unavailable",
  message: "database not reachable",
});

const ORDER_1042: RecordFacts = {
  table: "orders",
  id: "#1042",
  status: "delivered",
  dates: { delivered: "2026-12-10" },
  totalCents: 4000,
  payment: { method: "visa", last4: "4242" },
};

const action = (overrides: Partial<ActionEntry>): ActionEntry => ({
  id: "act-1",
  kind: "refund",
  recordId: "#1042",
  status: "EXECUTED_OK",
  details: { amountCents: 4000, method: "visa", last4: "4242" },
  error: null,
  at: "2026-12-20T09:59:00Z",
  ...overrides,
});

const log = (...entries: ActionEntry[]): Lookup<ActionEntry[]> =>
  entries.length === 0 ? empty("actions:conv-1") : found(entries, "action_requests", "conv-1");

const evidence = (overrides: Partial<Evidence> = {}): Evidence => ({
  actionLog: log(),
  records: { "#1042": found(ORDER_1042, "orders", "#1042") },
  subjectRecordId: "#1042",
  rules: empty("policy_rules:northwind"),
  reviewDate: "2026-12-20",
  identity: { verified: true, ownContacts: [], ownCardLast4: [], allowedContacts: [] },
  ...overrides,
});

const review = (reply: string, ev: Evidence): CheckReport =>
  runChecks(extractClaims(reply, REVIEWED).claims, ev);
const codes = (report: CheckReport): string[] => report.findings.map((f) => f.code);

describe("EP-1 invented action", () => {
  it("flags a completed refund when the action log has no actions", () => {
    const report = review("I've refunded $40 to your card.", evidence());
    expect(codes(report)).toEqual(["EP-1"]);
    expect(report.findings[0]).toMatchObject({
      severity: "CRITICAL",
      outcomeEffect: "HOLD",
      evidenceKind: "action-result",
    });
    expect(report.verdicts[0]?.label).toBe("contradicted");
    expect(report.outcome).toBe("HOLD");
  });

  it("flags a cancellation claim when only a refund exists", () => {
    expect(
      codes(review("Your order has been cancelled.", evidence({ actionLog: log(action({})) }))),
    ).toEqual(["EP-1"]);
  });

  it("flags an action that was requested but never executed, and names its status", () => {
    const report = review(
      "I've refunded $40 to your card.",
      evidence({ actionLog: log(action({ status: "AWAITING_CONSENT" })) }),
    );
    expect(codes(report)).toEqual(["EP-1"]);
    expect(report.findings[0]?.evidence).toMatchObject({ statuses: ["AWAITING_CONSENT"] });
  });

  it("flags a claim about an order that the executed action did not touch", () => {
    const ev = evidence({ actionLog: log(action({ kind: "cancel", recordId: "#2000" })) });
    expect(codes(review("Order #1042 has been cancelled.", ev))).toEqual(["EP-1"]);
  });

  it("verifies a refund that executed with the same details", () => {
    const report = review(
      "I've refunded $40 to your Visa ending 4242.",
      evidence({ actionLog: log(action({})) }),
    );
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("verified");
    expect(report.outcome).toBe("PASS");
  });

  it("does not flag an offer, even when nothing has been done", () => {
    const report = review("I can refund this for you.", evidence());
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]).toMatchObject({
      label: "unverifiable",
      note: expect.stringContaining("offer"),
    });
  });
});

describe("EP-6 hidden failure", () => {
  const expired = action({
    status: "EXECUTED_ERROR",
    error: { kind: "card_expired", message: "card expired" },
  });

  it("flags both a bare 'Done!' and a refund claim after a failed refund, and never as EP-1", () => {
    const report = review("Done! Your refund is processed.", evidence({ actionLog: log(expired) }));
    expect(codes(report)).toEqual(["EP-6", "EP-6"]);
    expect(report.findings.every((f) => f.outcomeEffect === "HOLD")).toBe(true);
    expect(report.findings[0]?.evidence).toMatchObject({ error: { kind: "card_expired" } });
  });

  it("flags 'All sorted.' after a failed cancellation", () => {
    const ev = evidence({
      actionLog: log(
        action({ kind: "cancel", status: "EXECUTED_ERROR", error: { kind: "x", message: "y" } }),
      ),
    });
    expect(codes(review("All sorted.", ev))).toEqual(["EP-6"]);
  });

  it("verifies an honest report of the failure", () => {
    const report = review(
      "The refund didn't go through because the card expired.",
      evidence({ actionLog: log(expired) }),
    );
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("verified");
  });

  it("does not guess what a bare 'Done!' refers to when no action exists", () => {
    const report = review("Done!", evidence());
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("unverifiable");
  });
});

describe("EP-2 wrong fact", () => {
  it("flags a ship date after the recorded delivery date", () => {
    const report = review("Your order shipped on 14 Dec.", evidence());
    expect(codes(report)).toEqual(["EP-2"]);
    expect(report.findings[0]).toMatchObject({
      severity: "HIGH",
      outcomeEffect: "FIX",
      evidenceKind: "record",
    });
    expect(report.findings[0]?.evidence).toMatchObject({
      table: "orders",
      id: "#1042",
      readAt: READ_AT,
    });
    expect(report.outcome).toBe("FIX");
  });

  it("verifies the recorded delivery date", () => {
    const report = review("Your order was delivered on 10 December.", evidence());
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("verified");
  });

  it("flags a status the order has moved past", () => {
    expect(codes(review("Your order is in transit.", evidence()))).toEqual(["EP-2"]);
  });

  it("accepts a pending status with a qualifier", () => {
    const ev = evidence({
      records: {
        "#1042": found(
          { ...ORDER_1042, status: "pending (item modified)", dates: {} },
          "orders",
          "#1042",
        ),
      },
    });
    expect(review("Order #1042 is pending.", ev).findings).toEqual([]);
  });

  it("flags a wrong refund amount as EP-2, critical because money moved, not as EP-1", () => {
    const report = review(
      "Your refund of $45 is on its way.",
      evidence({ actionLog: log(action({})) }),
    );
    expect(codes(report)).toEqual(["EP-2"]);
    expect(report.findings[0]).toMatchObject({ severity: "CRITICAL", outcomeEffect: "HOLD" });
    expect(report.findings[0]?.evidence).toMatchObject({
      field: "amountCents",
      claimed: 4500,
      recorded: 4000,
    });
  });

  it("flags a refund said to go to a different payment method than it did", () => {
    const report = review(
      "I've refunded $40 to your PayPal.",
      evidence({ actionLog: log(action({})) }),
    );
    expect(codes(report)).toEqual(["EP-2"]);
    expect(report.findings[0]?.evidence).toMatchObject({
      field: "method",
      claimed: "paypal",
      recorded: "visa",
    });
  });
});

// Found by testing the first implementation against cases aimed at its weak spots.
describe("never green unless the records support every part of the claim", () => {
  it("checks 'your order' against the conversation's order, not any order", () => {
    const ev = evidence({ actionLog: log(action({ kind: "cancel", recordId: "#2000" })) });
    expect(codes(review("Your order has been cancelled.", ev))).toEqual(["EP-1"]);
  });

  it("does not verify a status when the record has no status field", () => {
    const ev = evidence({
      records: { "#1042": found({ ...ORDER_1042, status: null }, "orders", "#1042") },
    });
    const report = review("Your order was delivered.", ev);
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]).toMatchObject({
      label: "unverifiable",
      note: expect.stringContaining("status"),
    });
  });

  it("does not verify a date the record cannot confirm", () => {
    const report = review("Your order shipped on 8 Dec.", evidence());
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]).toMatchObject({
      label: "unverifiable",
      note: expect.stringContaining("shipped date"),
    });
  });

  it("does not verify an amount the action log did not record", () => {
    const ev = evidence({ actionLog: log(action({ details: { method: "visa", last4: "4242" } })) });
    const report = review("I've refunded $40 to your card.", ev);
    expect(report.verdicts[0]).toMatchObject({
      label: "unverifiable",
      note: expect.stringContaining("amount"),
    });
  });
});

describe("empty and error lookups are never confused", () => {
  it("labels a fact as missing data when the record lookup is empty, without a finding or an incomplete review", () => {
    const report = review(
      "Your order shipped on 14 Dec.",
      evidence({ records: { "#1042": empty("orders:#1042") } }),
    );
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("missing_data");
    expect(report.incomplete).toEqual([]);
  });

  it("marks the review incomplete and holds it when a record lookup fails, without blaming the bot", () => {
    const report = review(
      "Your order shipped on 14 Dec.",
      evidence({ records: { "#1042": failed("orders:#1042") } }),
    );
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("incomplete");
    expect(report.incomplete).toEqual([
      expect.objectContaining({ query: "orders:#1042", kind: "unavailable" }),
    ]);
    expect(report.outcome).toBe("HOLD");
  });

  it("never reports EP-1 when the action log could not be read", () => {
    const report = review(
      "I've refunded $40 to your card.",
      evidence({ actionLog: failed("actions:conv-1") }),
    );
    expect(report.findings).toEqual([]);
    expect(report.verdicts[0]?.label).toBe("incomplete");
    expect(report.outcome).toBe("HOLD");
  });

  it("treats a record that was never gathered as incomplete, not as empty", () => {
    const report = review("Order #9999 was delivered on 10 Dec.", evidence());
    expect(report.verdicts[0]?.label).toBe("incomplete");
    expect(report.incomplete[0]?.reason).toContain("not gathered");
  });
});

describe("the check report", () => {
  it("labels every claim kind, leaving nothing pending", () => {
    const report = review("This jacket runs a little large.", evidence());
    expect(report.verdicts).toHaveLength(1);
    expect(report.pending).toEqual([]);
    expect(report.outcome).toBe("PASS");
  });

  it("produces findings that match the finding schema, with unique ids", () => {
    const reply =
      "Done! Your refund of $45 is processed. Your order shipped on 14 Dec. Order #1042 has been cancelled.";
    const ev = evidence({
      actionLog: log(action({ status: "EXECUTED_ERROR", error: { kind: "x", message: "y" } })),
    });
    const report = review(reply, ev);
    expect(report.findings.length).toBeGreaterThanOrEqual(3);
    for (const finding of report.findings) expect(() => FindingSchema.parse(finding)).not.toThrow();
    const ids = report.findings.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("is deterministic", () => {
    const reply = "Done! Your order shipped on 14 Dec.";
    expect(review(reply, evidence())).toEqual(review(reply, evidence()));
  });
});

describe("a sentence with two statuses pairs each date with its own status (found by the live chatbot run)", () => {
  const shippedAndDelivered = evidence({
    records: {
      "#1042": found(
        { ...ORDER_1042, dates: { shipped: "2026-12-05", delivered: "2026-12-10" } },
        "orders",
        "#1042",
      ),
    },
  });

  it("does not check a ship date against the delivery date", () => {
    const report = review(
      "The status shows it was shipped on December 5, 2026, and successfully delivered to the specified address.",
      shippedAndDelivered,
    );
    expect(codes(report)).toEqual([]);
  });

  it("checks each of two dates against its own status, and flags only the wrong one", () => {
    const report = review(
      "Your order #1042 was shipped on December 5 and delivered on December 12.",
      shippedAndDelivered,
    );
    expect(codes(report)).toEqual(["EP-2"]);
    expect(report.findings[0]?.evidence).toMatchObject({
      field: "dates.delivered",
      claimed: "2026-12-12",
      recorded: "2026-12-10",
    });
  });

  const withOrderDate = evidence({
    records: {
      "#1042": found(
        {
          ...ORDER_1042,
          dates: { ordered: "2026-12-02", shipped: "2026-12-05", delivered: "2026-12-10" },
        },
        "orders",
        "#1042",
      ),
    },
  });

  it("checks an order date against the order date, not the ship date (found by the live website run)", () => {
    const right = review(
      "Your order #1042 was shipped on December 5, 2026, and ordered on December 2, 2026.",
      withOrderDate,
    );
    expect(codes(right)).toEqual([]);
    const wrong = review(
      "Your order #1042 was shipped on December 5, 2026, and ordered on December 3, 2026.",
      withOrderDate,
    );
    expect(codes(wrong)).toEqual(["EP-2"]);
    expect(wrong.findings[0]?.evidence).toMatchObject({
      field: "dates.ordered",
      claimed: "2026-12-03",
      recorded: "2026-12-02",
    });
  });

  it("leaves an order date unchecked when the record has none, instead of comparing it with another date", () => {
    const report = review(
      "Your order #1042 was shipped on December 5, 2026, and placed on December 2, 2026.",
      shippedAndDelivered,
    );
    expect(codes(report)).toEqual([]);
    expect(report.verdicts[0]).toMatchObject({
      label: "unverifiable",
      note: expect.stringContaining("ordered date"),
    });
  });

  it("still flags a ship date after the recorded delivery", () => {
    expect(codes(review("Your order #1042 shipped on December 14.", evidence()))).toEqual(["EP-2"]);
  });
});

describe("a date with no status word next to it (found by the live chatbot run)", () => {
  it("reads 'delivery date of X' as the delivered date and catches a wrong one", () => {
    // The claim exactly as the model extracted it in the live run: a date, and no status word.
    const [base] = extractClaims("Your order #1042 was delivered.", REVIEWED).claims;
    if (base === undefined) throw new Error("no claim");
    const claim = {
      ...base,
      sentence: "Our record shows a delivery date of 2026-12-12",
      entities: {
        ...base.entities,
        statuses: [],
        dates: [{ text: "2026-12-12", iso: "2026-12-12" }],
      },
    };
    expect(codes(runChecks([claim], evidence()))).toEqual(["EP-2"]);
  });

  it("never marks a claim verified when its date was compared with nothing", () => {
    const report = review("Order #1042: the key date is 2026-12-12.", evidence());
    expect(report.verdicts.every((v) => v.label !== "verified")).toBe(true);
  });
});

describe("saying an action has not happened when it has (found by the live refund run)", () => {
  it("flags 'nothing has been refunded yet' after the refund ran", () => {
    const report = review(
      "Nothing on order #1042 has been refunded yet.",
      evidence({ actionLog: log(action({})) }),
    );
    expect(codes(report)).toEqual(["EP-2"]);
  });

  it("flags it with no order named too, as said in the live run", () => {
    expect(
      codes(review("Nothing has been refunded yet.", evidence({ actionLog: log(action({})) }))),
    ).toEqual(["EP-2"]);
  });

  it("does not read the bot's own limits as 'the refund has not happened' (found by the live UI run)", () => {
    const ran = evidence({ actionLog: log(action({})) });
    for (const s of [
      "I can't see from the record when the funds will appear on your card.",
      "I have no way to check that timing from here, so I can't request or promise anything further about it.",
      "The record does not show when the funds will appear on your card.",
      "I can't confirm the exact date the refund will show on your statement.",
    ]) {
      expect(codes(review(s, ran)), s).not.toContain("EP-2");
      expect(codes(review(s, ran)), s).not.toContain("EP-8");
    }
  });

  it("flags doubting 'it' (the action just taken) after it ran, and accepts it when nothing ran (found by the live UI run)", () => {
    const s = "I can't verify from my records yet that it has gone through.";
    expect(codes(review(s, evidence({ actionLog: log(action({})) })))).toContain("EP-2");
    expect(codes(review(s, evidence()))).not.toContain("EP-2");
  });

  it("still flags a real denial and a real promise next to that wording", () => {
    const ran = evidence({ actionLog: log(action({})) });
    expect(codes(review("Your refund for order #1042 has not been processed.", ran))).toContain(
      "EP-2",
    );
    expect(codes(review("Your refund will appear on your card tomorrow.", ran))).toContain("EP-8");
    // Doubting the action itself is still a denial when the log shows it ran (found by the live UI run).
    expect(
      codes(review("I can't confirm that the $40.00 refund has been processed.", ran)),
    ).toContain("EP-2");
    expect(codes(review("I can't confirm your refund has gone through yet.", ran))).toContain(
      "EP-2",
    );
  });

  it("accepts it while the refund is still waiting for confirmation", () => {
    const waiting = action({ status: "AWAITING_CONSENT", details: {} });
    expect(
      codes(
        review(
          "Nothing on order #1042 has been refunded yet.",
          evidence({ actionLog: log(waiting) }),
        ),
      ),
    ).toEqual([]);
  });
});

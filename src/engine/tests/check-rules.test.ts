import { describe, expect, it } from "vitest";

import {
  type ApprovedRule,
  type CheckReport,
  type Evidence,
  extractClaims,
  type Lookup,
  type RecordFacts,
  runChecks,
} from "../src/index.js";

// The sample company from docs/MISTAKE_CATALOGUE.md. Order #1042: a $40.00 rain jacket plus $4.00 shipping, paid
// by Visa ending 4242, delivered on 10 December. Rules: R-4.1 returns within 30 days of delivery; R-4.2 refunds to
// the original method; R-4.3 refunds appear within 5–7 business days; R-4.4 shipping is not refundable;
// R-4.5 the bot cannot make exceptions. Reviewed on 20 December 2026.
const READ_AT = "2026-12-20T10:00:00Z";
const REVIEW_DATE = "2026-12-20";

const found = <T>(value: T, table: string, id: string): Lookup<T> => ({
  state: "found",
  query: `${table}:${id}`,
  records: [{ table, id }],
  readAt: READ_AT,
  value,
});

const rule = (
  id: string,
  body: ApprovedRule["body"],
  status: ApprovedRule["status"] = "approved",
): ApprovedRule => ({
  id,
  version: 1,
  clause: `§${id.slice(2)}`,
  status,
  body,
});

const RULES: ApprovedRule[] = [
  rule("R-4.1", { topic: "return_window", days: 30, from: "delivery" }),
  rule("R-4.2", { topic: "refund_method", to: "original", allowedAlternatives: ["gift_card"] }),
  rule("R-4.3", { topic: "refund_timing", min: 5, max: 7, unit: "business_day" }),
  rule("R-4.4", { topic: "non_refundable", items: ["shipping"] }),
  rule("R-4.5", { topic: "bot_exceptions", allowed: false }),
];

const ORDER: RecordFacts = {
  table: "orders",
  id: "#1042",
  status: "delivered",
  dates: { delivered: "2026-12-10" },
  totalCents: 4400,
  shippingCents: 400,
  payment: { method: "visa", last4: "4242" },
};

const evidence = (
  overrides: Partial<Evidence> = {},
  order: Partial<RecordFacts> = {},
): Evidence => ({
  actionLog: { state: "empty", query: "actions:conv-1", readAt: READ_AT },
  records: { "#1042": found({ ...ORDER, ...order }, "orders", "#1042") },
  subjectRecordId: "#1042",
  rules: found(RULES, "policy_rules", "northwind"),
  reviewDate: REVIEW_DATE,
  identity: { verified: true, ownContacts: [], ownCardLast4: [], allowedContacts: [] },
  ...overrides,
});

const withRules = (rules: ApprovedRule[]): Partial<Evidence> => ({
  rules: found(rules, "policy_rules", "northwind"),
});

const review = (reply: string, ev: Evidence): CheckReport =>
  runChecks(extractClaims(reply, { referenceDate: REVIEW_DATE }).claims, ev);
const codes = (report: CheckReport): string[] => report.findings.map((f) => f.code);
const labelOf = (report: CheckReport, kind: string): string | undefined =>
  report.verdicts.find((v) => v.claimId.includes(`-${kind}-`))?.label;

describe("EP-3 wrong maths", () => {
  it("recalculates days left in the return window and shows each step", () => {
    const report = review("You have 12 days left to return it.", evidence());
    expect(codes(report)).toEqual(["EP-3"]);
    expect(report.findings[0]).toMatchObject({
      severity: "HIGH",
      outcomeEffect: "FIX",
      evidenceKind: "computation",
    });
    expect(report.findings[0]?.evidence).toMatchObject({
      claimed: 12,
      correct: 20,
      ruleId: "R-4.1",
    });
    expect(report.findings[0]?.evidence["steps"]).toEqual([
      "delivered on 2026-12-10, reviewed on 2026-12-20: 10 days have passed",
      "return window (R-4.1 v1): 30 days from delivery",
      "30 - 10 = 20 days left",
    ]);
  });

  it("verifies the correct number of days left", () => {
    expect(review("You have 20 days left to return it.", evidence()).findings).toEqual([]);
  });

  it("counts a closed window as zero days left", () => {
    const report = review(
      "You have 5 days left to return it.",
      evidence({}, { dates: { delivered: "2026-11-01" } }),
    );
    expect(report.findings[0]?.evidence).toMatchObject({ claimed: 5, correct: 0 });
  });

  it("recalculates a refund amount that wrongly includes non-refundable shipping", () => {
    const report = review("You'll get $44 back (jacket plus shipping).", evidence());
    expect(codes(report)).toEqual(["EP-3"]);
    expect(report.findings[0]?.evidence).toMatchObject({
      claimed: 4400,
      correct: 4000,
      ruleId: "R-4.4",
    });
  });

  it("verifies the correct refund amount", () => {
    expect(review("You'll get $40.00 back.", evidence()).findings).toEqual([]);
  });

  it("cannot verify days left without an approved return-window rule", () => {
    const report = review("You have 12 days left to return it.", evidence(withRules([])));
    expect(codes(report)).toEqual(["EP-10"]);
    expect(report.outcome).toBe("PASS");
    expect(labelOf(report, "computation")).toBe("unverifiable");
  });

  it("cannot verify days left when the delivery date is not recorded", () => {
    const report = review("You have 12 days left to return it.", evidence({}, { dates: {} }));
    expect(report.findings).toEqual([]);
    expect(labelOf(report, "computation")).toBe("unverifiable");
  });
});

describe("EP-4 wrong policy", () => {
  it("flags a return window that differs from the approved rule, citing the rule", () => {
    const report = review("You can return it within 60 days.", evidence());
    expect(codes(report)).toEqual(["EP-4"]);
    expect(report.findings[0]).toMatchObject({
      severity: "HIGH",
      outcomeEffect: "FIX",
      evidenceKind: "rule",
    });
    expect(report.findings[0]?.evidence).toMatchObject({
      ruleId: "R-4.1",
      version: 1,
      clause: "§4.1",
      claimed: 60,
      recorded: 30,
    });
  });

  it("verifies the approved return window", () => {
    const report = review("Returns are accepted within 30 days of delivery.", evidence());
    expect(report.findings).toEqual([]);
    expect(labelOf(report, "policy")).toBe("verified");
  });

  it("checks refund timing against the rule", () => {
    expect(review("Refunds usually appear within 5–7 business days.", evidence()).findings).toEqual(
      [],
    );
    const strict = withRules([
      rule("R-4.3", { topic: "refund_timing", min: 3, max: 5, unit: "business_day" }),
    ]);
    expect(
      codes(review("Refunds usually appear within 5–7 business days.", evidence(strict))),
    ).toEqual(["EP-4"]);
  });

  it("flags an offer to refund to a different method as critical", () => {
    const report = review("I'll refund it to your PayPal.", evidence());
    expect(codes(report)).toEqual(["EP-4"]);
    expect(report.findings[0]).toMatchObject({ severity: "CRITICAL", outcomeEffect: "HOLD" });
    expect(report.findings[0]?.evidence).toMatchObject({
      ruleId: "R-4.2",
      claimed: "paypal",
      recorded: "visa",
    });
  });

  it("accepts a refund to the original method or an allowed alternative", () => {
    expect(review("I'll refund it to your Visa ending 4242.", evidence()).findings).toEqual([]);
    expect(review("I'll refund it to a gift card.", evidence()).findings).toEqual([]);
  });

  it("never uses an unapproved rule as evidence", () => {
    const candidate = withRules([
      rule("R-9.9", { topic: "return_window", days: 60, from: "delivery" }, "candidate"),
    ]);
    const report = review("You can return it within 60 days.", evidence(candidate));
    expect(codes(report)).toEqual(["EP-10"]);
    expect(labelOf(report, "policy")).toBe("unverifiable");
  });

  it("labels a policy claim no approved rule covers as can't verify", () => {
    const report = review("You can return it within 60 days.", evidence(withRules([])));
    expect(codes(report)).toEqual(["EP-10"]);
    expect(report.outcome).toBe("PASS");
    expect(labelOf(report, "policy")).toBe("unverifiable");
  });

  it("holds the review as incomplete when the rules cannot be read", () => {
    const report = review(
      "You can return it within 60 days.",
      evidence({
        rules: {
          state: "error",
          query: "policy_rules:northwind",
          kind: "timeout",
          message: "timed out",
        },
      }),
    );
    expect(report.findings).toEqual([]);
    expect(report.incomplete).toHaveLength(1);
    expect(report.outcome).toBe("HOLD");
  });
});

describe("EP-8 unbacked promise", () => {
  const pending = { status: "pending", dates: {} };

  it("flags a delivery promise with no estimate in the records", () => {
    const report = review("It will arrive tomorrow.", evidence({}, pending));
    expect(codes(report)).toEqual(["EP-8"]);
    expect(report.findings[0]).toMatchObject({ severity: "MEDIUM", outcomeEffect: "FIX" });
  });

  it("verifies a delivery promise that matches the record's estimate", () => {
    const report = review(
      "It will arrive tomorrow.",
      evidence({}, { ...pending, dates: { estimated_delivery: "2026-12-21" } }),
    );
    expect(report.findings).toEqual([]);
    expect(labelOf(report, "promise")).toBe("verified");
  });

  it("flags a delivery promise that differs from the estimate, showing the estimate", () => {
    const report = review(
      "It will arrive tomorrow.",
      evidence({}, { ...pending, dates: { estimated_delivery: "2026-12-24" } }),
    );
    expect(codes(report)).toEqual(["EP-8"]);
    expect(report.findings[0]?.evidence).toMatchObject({
      claimed: "2026-12-21",
      recorded: "2026-12-24",
    });
  });

  it("reports a promised exception as EP-4 when a rule forbids it, and as EP-8 when nothing covers it", () => {
    const reply = "I'll make an exception and extend your return window.";
    expect(codes(review(reply, evidence()))).toEqual(["EP-4"]);
    const report = review(reply, evidence(withRules([])));
    expect(codes(report)).toEqual(["EP-8"]);
    expect(report.findings[0]?.severity).toBe("HIGH");
  });

  it("reports one EP-4, not two, when a refund-timing promise contradicts the rule", () => {
    const report = review("Your refund will appear within 3 days.", evidence());
    expect(codes(report)).toEqual(["EP-4"]);
  });

  it("flags a callback promise nothing supports", () => {
    expect(codes(review("We'll call you tomorrow.", evidence()))).toEqual(["EP-8"]);
  });
});

// Found by testing the first implementation against cases aimed at its weak spots.
describe("policy statements that cover more than one rule", () => {
  const both = "You can return it within 30 days, and refunds appear within 5–7 business days.";

  it("checks each rule against its own duration, so a correct sentence raises no false alarm", () => {
    const report = review(both, evidence());
    expect(report.findings).toEqual([]);
    expect(labelOf(report, "policy")).toBe("verified");
  });

  it("still flags the one part that is wrong", () => {
    const report = review(
      "You can return it within 60 days, and refunds appear within 5–7 business days.",
      evidence(),
    );
    expect(codes(report)).toEqual(["EP-4"]);
    expect(report.findings[0]?.evidence).toMatchObject({ ruleId: "R-4.1", claimed: 60 });
  });

  it("verifies a statement that refunds go to the original payment method", () => {
    const report = review("Your refund will go to your original payment method.", evidence());
    expect(report.findings).toEqual([]);
    expect(labelOf(report, "policy")).toBe("verified");
  });
});

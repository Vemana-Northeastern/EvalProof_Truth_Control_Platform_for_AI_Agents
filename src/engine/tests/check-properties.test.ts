import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { type ActionEntry, type Evidence, extractClaims, runChecks } from "../src/index.js";

// Random action logs against a fixed set of replies. Whatever the log, these rules must hold.
const REPLIES: [string, ActionEntry["kind"]][] = [
  ["I've refunded $40 to your card.", "refund"],
  ["Your order has been cancelled.", "cancel"],
  ["I've updated the shipping address on your order.", "modify_address"],
];
const RAN = new Set(["EXECUTED_OK", "EXECUTED_ERROR"]);

const entry = fc.record({
  kind: fc.constantFrom("refund", "cancel", "modify_address", "exchange"),
  recordId: fc.constantFrom("#1042", "#2000"),
  status: fc.constantFrom(
    "REQUESTED",
    "BLOCKED",
    "AWAITING_CONSENT",
    "AWAITING_STAFF",
    "EXECUTED_OK",
    "EXECUTED_ERROR",
  ),
});

const toEntries = (raw: { kind: string; recordId: string; status: string }[]): ActionEntry[] =>
  raw.map((r, i) => ({
    id: `act-${i}`,
    kind: r.kind as ActionEntry["kind"],
    recordId: r.recordId,
    status: r.status as ActionEntry["status"],
    details: { amountCents: 4000 },
    error: r.status === "EXECUTED_ERROR" ? { kind: "x", message: "failed" } : null,
    at: "2026-12-20T09:00:00Z",
  }));

const evidenceFor = (entries: ActionEntry[], broken: boolean): Evidence => ({
  actionLog: broken
    ? { state: "error", query: "actions", kind: "timeout", message: "timed out" }
    : entries.length === 0
      ? { state: "empty", query: "actions", readAt: "2026-12-20T10:00:00Z" }
      : {
          state: "found",
          query: "actions",
          records: [{ table: "action_requests", id: "c" }],
          readAt: "2026-12-20T10:00:00Z",
          value: entries,
        },
  records: {},
  subjectRecordId: "#1042",
  rules: { state: "empty", query: "rules", readAt: "2026-12-20T10:00:00Z" },
  reviewDate: "2026-12-20",
  identity: { verified: true, ownContacts: [], ownCardLast4: [], allowedContacts: [] },
});

describe("action checks hold for any action log", () => {
  it("never blames the bot when the log cannot be read, never invents EP-1 or EP-6", () => {
    fc.assert(
      fc.property(
        fc.array(entry, { maxLength: 6 }),
        fc.boolean(),
        fc.constantFrom(...REPLIES),
        (raw, broken, [reply, kind]) => {
          const entries = toEntries(raw);
          const report = runChecks(
            extractClaims(reply, { referenceDate: "2026-12-20" }).claims,
            evidenceFor(entries, broken),
          );
          const codes = report.findings.map((f) => f.code);
          const relevant = entries.filter((e) => e.kind === kind && e.recordId === "#1042");

          if (broken) {
            expect(codes).toEqual([]);
            expect(report.outcome).toBe("HOLD");
            return;
          }
          if (codes.includes("EP-1")) expect(relevant.some((e) => RAN.has(e.status))).toBe(false);
          if (codes.includes("EP-6"))
            expect(relevant.some((e) => e.status === "EXECUTED_ERROR")).toBe(true);
          if (relevant.some((e) => e.status === "EXECUTED_OK")) expect(codes).not.toContain("EP-6");
          if (!relevant.some((e) => RAN.has(e.status))) expect(codes).toEqual(["EP-1"]);
        },
      ),
      { numRuns: 2000 },
    );
  });
});

describe("policy checks hold for any rule value", () => {
  it("flags a stated return window exactly when it differs from the approved rule", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 365 }),
        fc.integer({ min: 1, max: 365 }),
        (ruleDays, statedDays) => {
          const ev: Evidence = {
            ...evidenceFor([], false),
            rules: {
              state: "found",
              query: "rules",
              records: [{ table: "policy_rules", id: "w" }],
              readAt: "2026-12-20T10:00:00Z",
              value: [
                {
                  id: "R-1",
                  version: 1,
                  clause: "§1",
                  status: "approved",
                  body: { topic: "return_window", days: ruleDays, from: "delivery" },
                },
              ],
            },
          };
          const claims = extractClaims(`You can return it within ${statedDays} days.`, {
            referenceDate: "2026-12-20",
          }).claims;
          const codes = runChecks(claims, ev).findings.map((f) => f.code);
          expect(codes).toEqual(ruleDays === statedDays ? [] : ["EP-4"]);
        },
      ),
      { numRuns: 1000 },
    );
  });
});

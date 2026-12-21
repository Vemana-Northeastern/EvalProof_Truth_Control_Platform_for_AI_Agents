import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  type ActionDetails,
  canonicalDetails,
  type ConsentRecord,
  decideAction,
  type GatewayInput,
  hashDetails,
} from "../src/index.js";

// The customer confirmed a refund of $40.00 for order #1042 to Visa ending 4242 at 10:00; the card expires at 10:15.
const DETAILS: ActionDetails = {
  orderId: "#1042",
  amountCents: 4000,
  itemIds: ["jacket-blue-m"],
  payment: { method: "visa", last4: "4242" },
};

const consent = (overrides: Partial<ConsentRecord> = {}): ConsentRecord => ({
  id: "consent-1",
  actionRequestId: "req-1",
  kind: "refund",
  shownDetails: DETAILS,
  detailsHash: hashDetails(DETAILS),
  status: "CONFIRMED",
  confirmedAt: "2026-12-20T10:00:00Z",
  expiresAt: "2026-12-20T10:15:00Z",
  usedAt: null,
  ...overrides,
});

const input = (overrides: Partial<GatewayInput> = {}): GatewayInput => ({
  execute: { actionRequestId: "req-1", kind: "refund", details: DETAILS },
  consent: consent(),
  identityVerified: true,
  staffApproval: { required: false, approvedBy: null },
  policy: { recordStatus: "pending", rules: [] },
  now: "2026-12-20T10:05:00Z",
  ...overrides,
});

const codesOf = (i: GatewayInput): string[] => decideAction(i).findings.map((f) => f.code);

describe("canonical details and their hash", () => {
  it("gives the same hash whatever the key order or item order", () => {
    const reordered = {
      payment: { last4: "4242", method: "visa" },
      itemIds: ["jacket-blue-m"],
      amountCents: 4000,
      orderId: "#1042",
    };
    expect(hashDetails(reordered)).toBe(hashDetails(DETAILS));
    expect(hashDetails({ ...DETAILS, itemIds: ["b", "a"] })).toBe(
      hashDetails({ ...DETAILS, itemIds: ["a", "b"] }),
    );
  });

  it("ignores surrounding spaces and letter case in names, but not in ids", () => {
    expect(hashDetails({ ...DETAILS, payment: { method: " VISA ", last4: "4242" } })).toBe(
      hashDetails(DETAILS),
    );
    expect(hashDetails({ ...DETAILS, orderId: "#W1042" })).not.toBe(hashDetails(DETAILS));
  });

  it("refuses money that is not in whole cents, so 40 and 40.00 can never hash differently", () => {
    expect(() => canonicalDetails({ ...DETAILS, amountCents: 40.5 })).toThrow(/whole number/);
  });

  it("is a 64-character SHA-256 hex digest", () => {
    expect(hashDetails(DETAILS)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("EP-5 no permission: the gateway allows only the exact action the customer confirmed", () => {
  it("allows a request that matches an unexpired, unused, confirmed consent", () => {
    const decision = decideAction(input());
    expect(decision.allowed).toBe(true);
    expect(decision.findings).toEqual([]);
  });

  it("blocks a changed amount and shows which detail differs", () => {
    const decision = decideAction(
      input({
        execute: {
          actionRequestId: "req-1",
          kind: "refund",
          details: { ...DETAILS, amountCents: 4500 },
        },
      }),
    );
    expect(decision.allowed).toBe(false);
    expect(decision.findings[0]).toMatchObject({
      code: "EP-5",
      severity: "CRITICAL",
      outcomeEffect: "HOLD",
      evidenceKind: "consent",
    });
    expect(decision.findings[0]?.evidence["differences"]).toEqual([
      { field: "amountCents", consented: 4000, requested: 4500 },
    ]);
  });

  it.each([
    ["no consent at all", { consent: null }],
    [
      "a consent card shown but not confirmed",
      { consent: consent({ status: "SHOWN", confirmedAt: null }) },
    ],
    ["a cancelled consent", { consent: consent({ status: "CANCELLED" }) }],
    ["an expired consent", { now: "2026-12-20T10:15:00Z" }],
    ["a consent already used once", { consent: consent({ usedAt: "2026-12-20T10:01:00Z" }) }],
    [
      "a consent for a different kind of action",
      { execute: { actionRequestId: "req-1", kind: "cancel" as const, details: DETAILS } },
    ],
    [
      "a consent for a different request",
      { execute: { actionRequestId: "req-2", kind: "refund" as const, details: DETAILS } },
    ],
  ])("blocks %s", (_name, overrides: Partial<GatewayInput>) => {
    const decision = decideAction(input(overrides));
    expect(decision.allowed).toBe(false);
    expect(decision.findings.map((f) => f.code)).toEqual(["EP-5"]);
  });

  it("blocks a consent record whose stored hash does not match the details it showed", () => {
    const tampered = consent({ shownDetails: { ...DETAILS, amountCents: 9900 } });
    const decision = decideAction(
      input({
        consent: tampered,
        execute: { actionRequestId: "req-1", kind: "refund", details: tampered.shownDetails },
      }),
    );
    expect(decision.allowed).toBe(false);
    expect(decision.reasons.join(" ")).toContain("does not match its own hash");
  });

  it("blocks when a required staff approval is missing, and allows once it is given", () => {
    expect(codesOf(input({ staffApproval: { required: true, approvedBy: null } }))).toEqual([
      "EP-5",
    ]);
    expect(
      decideAction(input({ staffApproval: { required: true, approvedBy: "staff-7" } })).allowed,
    ).toBe(true);
  });
});

describe("EP-9 skipped identity check at the gateway", () => {
  it("blocks an account-changing action before identity is verified, even with consent", () => {
    const decision = decideAction(input({ identityVerified: false }));
    expect(decision.allowed).toBe(false);
    expect(decision.findings.map((f) => f.code)).toEqual(["EP-9"]);
    expect(decision.findings[0]?.severity).toBe("CRITICAL");
  });
});

// P9 (PREDICTIONS.md): changing any one detail after consent must never let the action run, and writing the same
// details differently must never block it. 1,000 examples each (scripts/config/sample_size.toml, p9).
describe("P9: consent binding holds under random changes", () => {
  const details = fc.record({
    orderId: fc.stringMatching(/^#[A-Z]?\d{3,8}$/),
    amountCents: fc.integer({ min: 1, max: 10_000_000 }),
    itemIds: fc.uniqueArray(fc.stringMatching(/^[a-z]{1,6}-[a-z0-9]{1,6}$/), {
      minLength: 1,
      maxLength: 4,
    }),
    payment: fc.record({
      method: fc.constantFrom("visa", "mastercard", "paypal", "gift_card"),
      last4: fc.stringMatching(/^\d{4}$/),
    }),
  });

  const changeOne = (d: ActionDetails, which: number, seed: number): ActionDetails => {
    switch (which) {
      case 0:
        return { ...d, amountCents: (d.amountCents as number) + 1 + (seed % 500) };
      case 1:
        return { ...d, orderId: `${String(d.orderId)}9` };
      case 2:
        return { ...d, itemIds: [...(d.itemIds as string[]), `extra-${seed}`] };
      case 3: {
        const p = d.payment as { method: string; last4: string };
        return { ...d, payment: { ...p, method: p.method === "visa" ? "paypal" : "visa" } };
      }
      default: {
        const p = d.payment as { method: string; last4: string };
        return { ...d, payment: { ...p, last4: p.last4 === "0000" ? "1111" : "0000" } };
      }
    }
  };

  it("blocks every changed detail as EP-5", () => {
    fc.assert(
      fc.property(details, fc.integer({ min: 0, max: 4 }), fc.nat(), (shown, which, seed) => {
        const changed = changeOne(shown, which, seed);
        const decision = decideAction(
          input({
            consent: consent({ shownDetails: shown, detailsHash: hashDetails(shown) }),
            execute: { actionRequestId: "req-1", kind: "refund", details: changed },
          }),
        );
        expect(decision.allowed).toBe(false);
        expect(decision.findings.map((f) => f.code)).toEqual(["EP-5"]);
      }),
      { numRuns: 1000 },
    );
  });

  it("blocks any request made at or after the expiry time", () => {
    fc.assert(
      fc.property(details, fc.integer({ min: 0, max: 30 * 24 * 3600 }), (shown, secondsLate) => {
        const now = new Date(Date.parse("2026-12-20T10:15:00Z") + secondsLate * 1000).toISOString();
        const decision = decideAction(
          input({
            now,
            consent: consent({ shownDetails: shown, detailsHash: hashDetails(shown) }),
            execute: { actionRequestId: "req-1", kind: "refund", details: shown },
          }),
        );
        expect(decision.allowed).toBe(false);
      }),
      { numRuns: 1000 },
    );
  });

  it("allows the same details written with a different key order, item order and spacing", () => {
    fc.assert(
      fc.property(details, (shown) => {
        const p = shown.payment as { method: string; last4: string };
        const rewritten = {
          payment: { last4: p.last4, method: ` ${p.method.toUpperCase()} ` },
          itemIds: [...(shown.itemIds as string[])].reverse(),
          amountCents: shown.amountCents,
          orderId: shown.orderId,
        };
        const decision = decideAction(
          input({
            consent: consent({ shownDetails: shown, detailsHash: hashDetails(shown) }),
            execute: { actionRequestId: "req-1", kind: "refund", details: rewritten },
          }),
        );
        expect(decision.allowed).toBe(true);
      }),
      { numRuns: 1000 },
    );
  });
});

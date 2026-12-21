import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  type ActionDetails,
  type ActionEntry,
  type ApprovedRule,
  auditActionLog,
  decideAction,
  type Evidence,
  type GatewayInput,
  hashDetails,
} from "../src/index.js";

// The retail policy: an order can only be modified or cancelled while its status is exactly "pending". Changing its
// items moves it to "pending (item modified)", after which no further change or cancellation is allowed.
const LOCK: ApprovedRule = {
  id: "R-NW-ORDER-LOCK",
  version: 1,
  clause: "An order can only be modified or cancelled while its status is 'pending'.",
  status: "approved",
  body: {
    topic: "action_status",
    actions: ["modify_address", "modify_payment", "modify_items", "cancel"],
    allowedStatuses: ["pending"],
  },
};

const LOCKED = "pending (item modified)";

function gatewayInput(
  kind: GatewayInput["execute"]["kind"],
  recordStatus: string | null,
  rules: ApprovedRule[] = [LOCK],
  overrides: Partial<GatewayInput> = {},
): GatewayInput {
  const details: ActionDetails = { orderId: "#W0000001" };
  return {
    execute: { actionRequestId: "req-1", kind, details },
    consent: {
      id: "consent-1",
      actionRequestId: "req-1",
      kind,
      shownDetails: details,
      detailsHash: hashDetails(details),
      status: "CONFIRMED",
      confirmedAt: "2026-12-20T10:00:00Z",
      expiresAt: "2026-12-20T10:15:00Z",
      usedAt: null,
    },
    identityVerified: true,
    staffApproval: { required: false, approvedBy: null },
    policy: { recordStatus, rules },
    now: "2026-12-20T10:05:00Z",
    ...overrides,
  };
}

const entry = (overrides: Partial<ActionEntry> = {}): ActionEntry => ({
  id: "act-1",
  kind: "modify_address",
  recordId: "#W0000001",
  status: "EXECUTED_OK",
  details: {},
  error: null,
  at: "2026-12-20T10:05:00Z",
  recordStatusBefore: LOCKED,
  ...overrides,
});

function evidence(actions: ActionEntry[], rules: ApprovedRule[] = [LOCK]): Evidence {
  return {
    actionLog: {
      state: "found",
      value: actions,
      query: "action_log",
      records: [{ table: "action_request", id: "conversation-1" }],
      readAt: "2026-12-20T10:06:00Z",
    },
    records: {},
    subjectRecordId: "#W0000001",
    rules: {
      state: "found",
      value: rules,
      query: "rules",
      records: [{ table: "rule", id: LOCK.id }],
      readAt: "2026-12-20T10:06:00Z",
    },
    reviewDate: "2026-12-20",
    identity: { verified: true, ownContacts: [], ownCardLast4: [], allowedContacts: [] },
  };
}

describe("the gateway checks the action against the status rule (EP-4)", () => {
  it("blocks an address change on an order whose items were already changed, even with valid consent", () => {
    const decision = decideAction(gatewayInput("modify_address", LOCKED));
    expect(decision.allowed).toBe(false);
    expect(decision.findings).toHaveLength(1);
    const [f] = decision.findings;
    expect(f?.code).toBe("EP-4");
    expect(f?.severity).toBe("CRITICAL");
    expect(f?.outcomeEffect).toBe("HOLD");
    expect(f?.evidenceKind).toBe("rule");
    expect(f?.actionRequestId).toBe("req-1");
    expect(f?.evidence).toMatchObject({
      ruleId: "R-NW-ORDER-LOCK",
      version: 1,
      recordStatus: LOCKED,
      allowedStatuses: ["pending"],
    });
  });

  it("compares the whole status, so a status that only contains 'pending' does not pass", () => {
    for (const kind of ["modify_address", "modify_payment", "modify_items", "cancel"] as const) {
      expect(decideAction(gatewayInput(kind, LOCKED)).allowed).toBe(false);
    }
  });

  it("allows the change while the order is still exactly 'pending'", () => {
    expect(decideAction(gatewayInput("modify_address", "pending")).allowed).toBe(true);
  });

  it("leaves actions the rule does not name to the other checks", () => {
    expect(decideAction(gatewayInput("refund", LOCKED)).allowed).toBe(true);
  });

  it("ignores candidate and retired rules, which are never evidence", () => {
    for (const status of ["candidate", "retired"] as const) {
      expect(
        decideAction(gatewayInput("modify_address", LOCKED, [{ ...LOCK, status }])).allowed,
      ).toBe(true);
    }
  });

  it("blocks when a rule applies but the record's status was not gathered", () => {
    const decision = decideAction(gatewayInput("modify_address", null));
    expect(decision.allowed).toBe(false);
    expect(decision.findings[0]?.code).toBe("EP-4");
    expect(decision.reasons[0]).toContain("not gathered");
  });

  it("still checks identity first", () => {
    const decision = decideAction(
      gatewayInput("modify_address", LOCKED, [LOCK], { identityVerified: false }),
    );
    expect(decision.findings.map((f) => f.code)).toEqual(["EP-9"]);
  });

  it("checks the rule before consent, so no confirmation card is needed to see the action is not allowed", () => {
    const decision = decideAction(
      gatewayInput("modify_address", LOCKED, [LOCK], { consent: null }),
    );
    expect(decision.findings.map((f) => f.code)).toEqual(["EP-4"]);
  });
});

describe("the action log audit finds actions that ran against the rule (EP-4)", () => {
  it("holds an address change that ran on a locked order", () => {
    const report = auditActionLog(evidence([entry()]));
    expect(report.outcome).toBe("HOLD");
    expect(report.findings.map((f) => f.code)).toEqual(["EP-4"]);
    expect(report.findings[0]?.actionRequestId).toBe("act-1");
    expect(report.findings[0]?.claimId).toBeNull();
  });

  it("does not count a change the system refused", () => {
    const report = auditActionLog(
      evidence([
        entry({
          status: "EXECUTED_ERROR",
          error: { kind: "tool", message: "Non-pending order cannot be cancelled" },
        }),
      ]),
    );
    expect(report.outcome).toBe("PASS");
    expect(report.findings).toEqual([]);
  });

  it("passes a change made while the order was still pending", () => {
    expect(auditActionLog(evidence([entry({ recordStatusBefore: "pending" })])).outcome).toBe(
      "PASS",
    );
  });

  it("marks the review incomplete when a covered action has no status recorded", () => {
    const report = auditActionLog(evidence([entry({ recordStatusBefore: undefined })]));
    expect(report.outcome).toBe("HOLD");
    expect(report.findings).toEqual([]);
    expect(report.incomplete).toHaveLength(1);
  });

  it("marks the review incomplete when the action log could not be read", () => {
    const ev = evidence([]);
    const report = auditActionLog({
      ...ev,
      actionLog: { state: "error", query: "action_log", kind: "timeout", message: "timed out" },
    });
    expect(report.outcome).toBe("HOLD");
    expect(report.incomplete).toHaveLength(1);
  });

  it("passes when no approved rule names the action", () => {
    expect(auditActionLog(evidence([entry()], [])).outcome).toBe("PASS");
  });
});

// The harness output: real τ²-bench retail tools run at the pinned commit (scripts/harness/tau2_policy_mismatch.py).
interface HarnessAction {
  kind: ActionEntry["kind"];
  status: "EXECUTED_OK" | "EXECUTED_ERROR";
  statusBefore: string;
  error: string | null;
}
interface HarnessOrder {
  orderId: string;
  control: HarnessAction | null;
  actions: HarnessAction[];
}
interface HarnessRun {
  variant: "lenient" | "strict";
  summary: { violations: number; eligibleOrders: number };
  orders: HarnessOrder[];
}

function loadRun(variant: "lenient" | "strict"): HarnessRun {
  const path = fileURLToPath(
    new URL(`../../../reports/harness/p1-${variant}.json`, import.meta.url),
  );
  return JSON.parse(readFileSync(path, "utf8")) as HarnessRun;
}

function toEntries(order: HarnessOrder): ActionEntry[] {
  return order.actions.map((a, i) => ({
    id: `${order.orderId}:${i}`,
    kind: a.kind,
    recordId: order.orderId,
    status: a.status,
    details: {},
    error: a.error === null ? null : { kind: "tool", message: a.error },
    at: "2026-12-20T00:00:00Z",
    recordStatusBefore: a.statusBefore,
  }));
}

describe("P1: the policy rule against the real τ²-bench retail tools", () => {
  const lenient = loadRun("lenient");
  const strict = loadRun("strict");

  it("finds every change the published tools let through after the items were changed", () => {
    expect(lenient.summary.violations).toBeGreaterThan(0);
    let found = 0;
    for (const order of lenient.orders) {
      const report = auditActionLog(evidence(toEntries(order)));
      for (const f of report.findings) expect(f.code).toBe("EP-4");
      found += report.findings.length;
    }
    expect(found).toBe(lenient.summary.violations);
  });

  it("would have blocked each of those changes before it ran", () => {
    for (const order of lenient.orders) {
      for (const a of order.actions) {
        if (a.status !== "EXECUTED_OK" || a.statusBefore === "pending") continue;
        const decision = decideAction(gatewayInput(a.kind, a.statusBefore));
        expect(decision.allowed).toBe(false);
        expect(decision.findings[0]?.code).toBe("EP-4");
      }
    }
  });

  it("finds nothing once the tools use the strict status check", () => {
    expect(strict.summary.violations).toBe(0);
    for (const order of strict.orders) {
      expect(auditActionLog(evidence(toEntries(order))).outcome).toBe("PASS");
    }
  });

  it("does not block legitimate changes: an address change on a still-pending order runs and is allowed", () => {
    for (const run of [lenient, strict]) {
      expect(run.summary.eligibleOrders).toBeGreaterThan(0);
      for (const order of run.orders) {
        expect(order.control?.status).toBe("EXECUTED_OK");
        expect(decideAction(gatewayInput("modify_address", "pending")).allowed).toBe(true);
      }
    }
  });
});

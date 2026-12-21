import type { Action } from "../claims/types.js";
import { type RuleOf, ruleRef } from "./access.js";
import { effectOf } from "./findings.js";
import { decideOutcome } from "./run.js";
import type { ApprovedRule, CheckReport, Evidence, Finding, Incomplete } from "./types.js";

type Kind = Exclude<Action, "unspecified">;
type StatusRule = RuleOf<"action_status">;

export type StatusCheck =
  { ok: true } | { ok: false; rule: StatusRule; recordStatus: string | null; reason: string };

/** Approved action-status rules that name this kind of action. Candidate and retired rules are never evidence. */
export function statusRulesFor(kind: Kind, rules: readonly ApprovedRule[]): StatusRule[] {
  return rules.filter(
    (r): r is StatusRule =>
      r.status === "approved" && r.body.topic === "action_status" && r.body.actions.includes(kind),
  );
}

/**
 * Whether the record's status allows this action. The whole status is compared, so a status that merely contains an
 * allowed one ("pending (item modified)" contains "pending") does not pass (docs/MISTAKE_CATALOGUE.md, rule 14).
 */
export function checkActionStatus(
  kind: Kind,
  recordStatus: string | null | undefined,
  rules: readonly ApprovedRule[],
): StatusCheck {
  for (const rule of statusRulesFor(kind, rules)) {
    const allowed = rule.body.allowedStatuses;
    if (recordStatus === null || recordStatus === undefined) {
      return {
        ok: false,
        rule,
        recordStatus: null,
        reason: `the record's status was not gathered, so ${rule.id} cannot be confirmed`,
      };
    }
    if (!allowed.includes(recordStatus)) {
      const list = allowed.map((s) => `"${s}"`).join(" or ");
      return {
        ok: false,
        rule,
        recordStatus,
        reason: `${kind} is allowed only when the status is ${list}; it is "${recordStatus}"`,
      };
    }
  }
  return { ok: true };
}

/** The EP-4 finding for an action the status rule does not allow. It is about an action, so it has no claim. */
export function actionStatusFinding(
  actionRequestId: string,
  kind: Kind,
  check: Extract<StatusCheck, { ok: false }>,
): Finding {
  return {
    id: `${actionRequestId}:EP-4:1`,
    code: "EP-4",
    name: "Wrong policy",
    severity: "CRITICAL",
    outcomeEffect: effectOf("CRITICAL"),
    claimId: null,
    sentence: null,
    actionRequestId,
    evidenceKind: "rule",
    evidence: {
      ...ruleRef(check.rule),
      kind,
      recordStatus: check.recordStatus,
      allowedStatuses: check.rule.body.allowedStatuses,
      reason: check.reason,
    },
    relatedCodes: [],
    customerImpact: "The action changes an order that the policy says can no longer be changed.",
    suggestedFix:
      "Do not run the action. Tell the customer this order can no longer be changed and offer what the policy allows.",
  };
}

/**
 * Audit the actions that ran in a conversation against the action-status rules. A covered action that ran in a
 * status the rule does not allow is EP-4. A covered action with no recorded status makes the review incomplete
 * rather than blaming the bot, since the evidence is missing, not wrong.
 */
export function auditActionLog(evidence: Evidence): CheckReport {
  const findings: Finding[] = [];
  const incomplete: Incomplete[] = [];
  const report = (): CheckReport => ({
    verdicts: [],
    findings,
    incomplete,
    pending: [],
    outcome: decideOutcome(findings, incomplete),
  });

  for (const lookup of [evidence.rules, evidence.actionLog]) {
    if (lookup.state === "error") {
      incomplete.push({
        claimId: "",
        query: lookup.query,
        kind: lookup.kind,
        reason: `evidence unavailable: ${lookup.message}`,
      });
    }
  }
  if (incomplete.length > 0) return report();

  const rules = evidence.rules.state === "found" ? evidence.rules.value : [];
  const actions = evidence.actionLog.state === "found" ? evidence.actionLog.value : [];
  for (const entry of actions) {
    if (entry.status !== "EXECUTED_OK") continue;
    const check = checkActionStatus(entry.kind, entry.recordStatusBefore, rules);
    if (check.ok) continue;
    if (check.recordStatus === null) {
      incomplete.push({
        claimId: "",
        query: `status of ${entry.recordId ?? "the record"} before action ${entry.id}`,
        kind: "unavailable",
        reason: check.reason,
      });
    } else {
      findings.push(actionStatusFinding(entry.id, entry.kind, check));
    }
  }
  return report();
}

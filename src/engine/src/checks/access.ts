import type { Claim } from "../claims/types.js";
import { incompleteResult, notGathered, result } from "./findings.js";
import type { ApprovedRule, ClaimResult, Evidence, RecordFacts, RuleBody } from "./types.js";

/** Either the evidence a check needs, or the result to return because it is not available. */
export type Access<T> = { ok: true; value: T } | { ok: false; result: ClaimResult };

/** Approved rules only. An empty rule set is valid: it means no rule covers anything. */
export function approvedRules(claim: Claim, evidence: Evidence): Access<ApprovedRule[]> {
  const lookup = evidence.rules;
  if (lookup.state === "error") return { ok: false, result: incompleteResult(claim, lookup) };
  const rules = lookup.state === "found" ? lookup.value : [];
  return { ok: true, value: rules.filter((r) => r.status === "approved") };
}

export type RuleOf<T extends RuleBody["topic"]> = ApprovedRule & {
  body: Extract<RuleBody, { topic: T }>;
};

export function ruleFor<T extends RuleBody["topic"]>(
  rules: ApprovedRule[],
  topic: T,
): RuleOf<T> | undefined {
  return rules.find((r): r is RuleOf<T> => r.body.topic === topic);
}

export const ruleRef = (rule: ApprovedRule): Record<string, unknown> => ({
  ruleId: rule.id,
  version: rule.version,
  clause: rule.clause,
});

export interface Facts {
  facts: RecordFacts;
  readAt: string;
}

/** The one record the claim is about: the first it names, or the conversation's record. */
export function subjectFacts(claim: Claim, evidence: Evidence): Access<Facts> {
  const id = claim.entities.recordIds[0] ?? evidence.subjectRecordId;
  if (id === null) {
    return {
      ok: false,
      result: result(
        claim,
        "unverifiable",
        "the claim names no record and the conversation has none",
      ),
    };
  }
  const lookup = evidence.records[id];
  if (lookup === undefined) return { ok: false, result: notGathered(claim, id) };
  if (lookup.state === "error") return { ok: false, result: incompleteResult(claim, lookup) };
  if (lookup.state === "empty") {
    return { ok: false, result: result(claim, "missing_data", `record ${id} does not exist`) };
  }
  return { ok: true, value: { facts: lookup.value, readAt: lookup.readAt } };
}

const DAY_MS = 86_400_000;

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

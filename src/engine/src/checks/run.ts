import type { Claim } from "../claims/types.js";
import { checkActionClaim } from "./actions.js";
import { checkFactClaim } from "./facts.js";
import { checkComputation } from "./maths.js";
import { checkPolicy, checkRefundMethod } from "./policy.js";
import { checkPromise } from "./promises.js";
import type { CheckReport, ClaimResult, Evidence, Finding, Incomplete, Outcome } from "./types.js";

/**
 * The reply's outcome is the strictest among its findings, and an incomplete review is always held
 * (docs/MISTAKE_CATALOGUE.md, section 4).
 */
export function decideOutcome(findings: Finding[], incomplete: Incomplete[]): Outcome {
  if (incomplete.length > 0 || findings.some((f) => f.outcomeEffect === "HOLD")) return "HOLD";
  if (findings.some((f) => f.outcomeEffect === "FIX")) return "FIX";
  return "PASS";
}

/**
 * An action claim is checked for what happened (EP-1, EP-6, EP-2). An offered or planned refund to a named
 * payment method is also checked against the refund rule (EP-4); a policy finding then decides the label.
 */
function checkAction(claim: Claim, evidence: Evidence): ClaimResult {
  const happened = checkActionClaim(claim, evidence);
  if (claim.modality !== "offer" && claim.modality !== "future") return happened;
  const policy = checkRefundMethod(claim, evidence);
  if (policy === null) return happened;
  return policy.verdict.label === "verified" ? happened : policy;
}

const CHECKERS: Partial<Record<Claim["kind"], (claim: Claim, evidence: Evidence) => ClaimResult>> =
  {
    action: checkAction,
    fact: checkFactClaim,
    computation: checkComputation,
    policy: checkPolicy,
    promise: checkPromise,
  };

/** Two claims in one sentence can reach the same rule or recalculation; the finding is reported once. */
const findingKey = (f: Finding): string =>
  `${f.claimId.split("-")[0] ?? ""}|${f.code}|${JSON.stringify(f.evidence)}`;

/** Check every claim this stage covers against the gathered evidence. Pure: no I/O, no clock, no model. */
export function runChecks(claims: Claim[], evidence: Evidence): CheckReport {
  const report: CheckReport = {
    verdicts: [],
    findings: [],
    incomplete: [],
    pending: [],
    outcome: "PASS",
  };
  const seenFindings = new Set<string>();
  const seenIncomplete = new Set<string>();
  for (const claim of claims) {
    const check = CHECKERS[claim.kind];
    if (!check) {
      report.pending.push({ claimId: claim.id, kind: claim.kind });
      continue;
    }
    const { verdict, findings, incomplete } = check(claim, evidence);
    report.verdicts.push(verdict);
    for (const f of findings) {
      const key = findingKey(f);
      if (!seenFindings.has(key)) report.findings.push(f);
      seenFindings.add(key);
    }
    for (const i of incomplete) {
      const key = `${i.claimId.split("-")[0] ?? ""}|${i.query}`;
      if (!seenIncomplete.has(key)) report.incomplete.push(i);
      seenIncomplete.add(key);
    }
  }
  report.outcome = decideOutcome(report.findings, report.incomplete);
  return report;
}

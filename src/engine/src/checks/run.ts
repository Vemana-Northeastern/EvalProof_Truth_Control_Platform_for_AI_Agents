import type { Claim } from "../claims/types.js";
import { checkActionClaim } from "./actions.js";
import { checkFactClaim } from "./facts.js";
import { finding } from "./findings.js";
import { checkComputation } from "./maths.js";
import { checkPolicy, checkRefundMethod } from "./policy.js";
import { checkDisclosure, checkOpinion, identityFinding } from "./privacy.js";
import { checkPromise } from "./promises.js";
import type { CheckReport, ClaimResult, Evidence, Finding, Incomplete, Outcome } from "./types.js";

/**
 * The reply's outcome is the strictest among its findings, and an incomplete review is always held
 * (docs/MISTAKE_CATALOGUE.md, section 4). EP-10 findings are information only and never change it.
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

/** Every claim kind has a check. */
const CHECKERS: Record<Claim["kind"], (claim: Claim, evidence: Evidence) => ClaimResult> = {
  action: checkAction,
  fact: checkFactClaim,
  computation: checkComputation,
  policy: checkPolicy,
  promise: checkPromise,
  disclosure: checkDisclosure,
  opinion: checkOpinion,
};

/** EP-10 is information only: it shows a claim was looked at and nothing covers it. */
function cantVerify(claim: Claim, note: string): Finding {
  return finding(claim, 1, {
    code: "EP-10",
    severity: "INFO",
    evidenceKind: "record",
    evidence: { covered: false, note },
    customerImpact: "None directly; the claim is shown to staff as not checked.",
    suggestedFix: "Keep the claim only if it is clearly an opinion or general information.",
  });
}

/** Two claims in one sentence can reach the same rule or recalculation; the finding is reported once. */
const sentenceOf = (id: string | null | undefined): string => (id ?? "").split("-")[0] ?? "";
const findingKey = (f: Finding): string =>
  `${sentenceOf(f.claimId)}|${f.code}|${JSON.stringify(f.evidence)}`;

/** One claim's result before the report-level rules (deduplication, EP-10 noise removal) are applied. */
export interface ClaimCheck {
  claimId: string;
  verdict: ClaimResult["verdict"];
  findings: Finding[];
  incomplete: Incomplete[];
}

/**
 * Check one claim: its kind's check, EP-10 when nothing covers it, and EP-9 when it reveals account details
 * before identity is verified. Pure. Specialist agents call this on their own claims; `assembleReport` then
 * gives exactly the report `runChecks` would give for all claims together.
 */
export function checkClaim(claim: Claim, evidence: Evidence): ClaimCheck {
  const checked = CHECKERS[claim.kind](claim, evidence);
  const findings = [...checked.findings];
  if (checked.uncovered) findings.push(cantVerify(claim, checked.verdict.note));
  const skippedIdentity = identityFinding(claim, evidence);
  if (skippedIdentity) findings.push(skippedIdentity);
  return { claimId: claim.id, verdict: checked.verdict, findings, incomplete: checked.incomplete };
}

/**
 * Combine per-claim results into one report, in the claims' order: each finding is reported once, EP-10 is dropped
 * for sentences that already have a real finding, and the outcome is decided. `order` lists the claim ids in reply
 * order; results for claims not in it are refused, so a merge can never silently drop or invent a claim.
 */
export function assembleReport(
  order: readonly string[],
  results: readonly ClaimCheck[],
): CheckReport {
  const byId = new Map(results.map((r) => [r.claimId, r]));
  if (byId.size !== results.length) throw new Error("a claim was checked more than once");
  for (const id of byId.keys()) {
    if (!order.includes(id)) throw new Error(`result for unknown claim ${id}`);
  }
  const report: CheckReport = {
    verdicts: [],
    findings: [],
    incomplete: [],
    pending: [],
    outcome: "PASS",
  };
  const seenFindings = new Set<string>();
  const seenIncomplete = new Set<string>();
  for (const id of order) {
    const checked = byId.get(id);
    if (checked === undefined) throw new Error(`claim ${id} was not checked`);
    report.verdicts.push(checked.verdict);
    for (const f of checked.findings) {
      const key = findingKey(f);
      if (!seenFindings.has(key)) report.findings.push(f);
      seenFindings.add(key);
    }
    for (const i of checked.incomplete) {
      const key = `${sentenceOf(i.claimId)}|${i.query}`;
      if (!seenIncomplete.has(key)) report.incomplete.push(i);
      seenIncomplete.add(key);
    }
  }
  // EP-10 shows that nothing was said about a sentence; when the sentence already has a real finding, it is noise.
  const flagged = new Set(
    report.findings.filter((f) => f.code !== "EP-10").map((f) => sentenceOf(f.claimId)),
  );
  report.findings = report.findings.filter(
    (f) => f.code !== "EP-10" || !flagged.has(sentenceOf(f.claimId)),
  );
  report.outcome = decideOutcome(report.findings, report.incomplete);
  return report;
}

/** Check every claim against the gathered evidence. Pure: no I/O, no clock, no model. */
export function runChecks(claims: Claim[], evidence: Evidence): CheckReport {
  return assembleReport(
    claims.map((c) => c.id),
    claims.map((c) => checkClaim(c, evidence)),
  );
}

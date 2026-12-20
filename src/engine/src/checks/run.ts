import type { Claim } from "../claims/types.js";
import { checkActionClaim } from "./actions.js";
import { checkFactClaim } from "./facts.js";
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

const CHECKERS: Partial<Record<Claim["kind"], (claim: Claim, evidence: Evidence) => ClaimResult>> =
  {
    action: checkActionClaim,
    fact: checkFactClaim,
  };

/** Check every claim this stage covers against the gathered evidence. Pure: no I/O, no clock, no model. */
export function runChecks(claims: Claim[], evidence: Evidence): CheckReport {
  const report: CheckReport = {
    verdicts: [],
    findings: [],
    incomplete: [],
    pending: [],
    outcome: "PASS",
  };
  for (const claim of claims) {
    const check = CHECKERS[claim.kind];
    if (!check) {
      report.pending.push({ claimId: claim.id, kind: claim.kind });
      continue;
    }
    const { verdict, findings, incomplete } = check(claim, evidence);
    report.verdicts.push(verdict);
    report.findings.push(...findings);
    report.incomplete.push(...incomplete);
  }
  report.outcome = decideOutcome(report.findings, report.incomplete);
  return report;
}

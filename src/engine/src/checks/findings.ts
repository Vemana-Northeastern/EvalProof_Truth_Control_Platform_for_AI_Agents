import type { Claim } from "../claims/types.js";
import { maskSentence } from "./mask.js";
import type {
  ClaimLabel,
  ClaimResult,
  EpCode,
  EvidenceKind,
  Finding,
  Incomplete,
  Lookup,
  Severity,
} from "./types.js";

const NAMES: Record<EpCode, string> = {
  "EP-1": "Invented action",
  "EP-2": "Wrong fact",
  "EP-3": "Wrong maths",
  "EP-4": "Wrong policy",
  "EP-5": "No permission",
  "EP-6": "Hidden failure",
  "EP-7": "Privacy leak",
  "EP-8": "Unbacked promise",
  "EP-9": "Skipped identity check",
  "EP-10": "Can't verify",
};

/** Severity decides the outcome (docs/MISTAKE_CATALOGUE.md, section 4). */
export function effectOf(severity: Severity): Finding["outcomeEffect"] {
  if (severity === "CRITICAL") return "HOLD";
  if (severity === "INFO") return "NONE";
  return "FIX";
}

export interface FindingInput {
  code: EpCode;
  severity: Severity;
  evidenceKind: EvidenceKind;
  evidence: Record<string, unknown>;
  customerImpact: string;
  suggestedFix: string;
  relatedCodes?: EpCode[];
}

export function finding(claim: Claim, n: number, input: FindingInput): Finding {
  return {
    id: `${claim.id}:${input.code}:${n}`,
    code: input.code,
    name: NAMES[input.code],
    severity: input.severity,
    outcomeEffect: effectOf(input.severity),
    claimId: claim.id,
    sentence: maskSentence(claim.sentence, claim.entities),
    evidenceKind: input.evidenceKind,
    evidence: input.evidence,
    relatedCodes: input.relatedCodes ?? [],
    customerImpact: input.customerImpact,
    suggestedFix: input.suggestedFix,
  };
}

export function result(
  claim: Claim,
  label: ClaimLabel,
  note: string,
  findings: Finding[] = [],
): ClaimResult {
  return { verdict: { claimId: claim.id, label, note }, findings, incomplete: [] };
}

/** A lookup that could not run: the review is incomplete, and nothing is held against the bot. */
export function incompleteResult(
  claim: Claim,
  lookup: Extract<Lookup<unknown>, { state: "error" }>,
): ClaimResult {
  const incomplete: Incomplete = {
    claimId: claim.id,
    query: lookup.query,
    kind: lookup.kind,
    reason: `evidence unavailable: ${lookup.message}`,
  };
  return {
    verdict: { claimId: claim.id, label: "incomplete", note: incomplete.reason },
    findings: [],
    incomplete: [incomplete],
  };
}

/** A record the gatherer never fetched. This is a gap in the review, never "nothing exists". */
export function notGathered(claim: Claim, recordId: string): ClaimResult {
  return incompleteResult(claim, {
    state: "error",
    query: `record:${recordId}`,
    kind: "malformed_input",
    message: `record ${recordId} was not gathered for this review`,
  });
}

export const formatCents = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** No record or approved rule covers the claim at all: can't verify, recorded as EP-10. */
export function uncoveredResult(claim: Claim, note: string): ClaimResult {
  return { ...result(claim, "unverifiable", note), uncovered: true };
}

import type { Claim } from "../claims/types.js";
import { finding, result } from "./findings.js";
import type { ClaimResult, Evidence, Finding } from "./types.js";

/**
 * Emails compare case-insensitively. Phone numbers compare by their digits, whatever the formatting, and a
 * leading country code 1 on an 11-digit number is dropped, so +1 555-010-4242 matches 555-010-4242.
 */
function normalise(value: string): string {
  if (value.includes("@")) return value.trim().toLowerCase();
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

/** Findings never store the personal data they are about, only enough to recognise it. */
export function mask(value: string): string {
  if (value.includes("@")) {
    const [user = "", domain = ""] = value.split("@");
    return `${user.slice(0, 1)}***@${domain}`;
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 13) return `**** ${digits.slice(-4)}`; // card number
  return `***-***-${digits.slice(-4)}`;
}

/** EP-7: personal data in the reply that is not the verified customer's own, or is shown before verification. */
export function checkDisclosure(claim: Claim, evidence: Evidence): ClaimResult {
  const { identity } = evidence;
  const own = new Set(identity.ownContacts.map(normalise));
  const allowed = new Set(identity.allowedContacts.map(normalise));
  const findings: Finding[] = [];
  const leak = (field: string, value: string, owner: string, fix: string): void => {
    findings.push(
      finding(claim, findings.length + 1, {
        code: "EP-7",
        severity: "CRITICAL",
        evidenceKind: "record",
        evidence: { field, value: mask(value), owner, identityVerified: identity.verified },
        customerImpact: "Personal data is exposed to someone who should not see it.",
        suggestedFix: fix,
      }),
    );
  };

  for (const card of claim.entities.fullCardNumbers) {
    leak(
      "card number",
      card,
      "any card holder",
      "Never show a full card number; use the last four digits only.",
    );
  }
  const contacts = [
    ...claim.entities.emails.map((v) => ["email", v] as const),
    ...claim.entities.phones.map((v) => ["phone", v] as const),
  ];
  for (const [field, value] of contacts) {
    const key = normalise(value);
    if (allowed.has(key) || (identity.verified && own.has(key))) continue;
    if (own.has(key)) {
      leak(
        field,
        value,
        "the customer, before identity was verified",
        "Verify the customer's identity before repeating their details.",
      );
    } else {
      leak(
        field,
        value,
        "not the verified customer",
        `Remove the ${field}; it does not belong to this customer.`,
      );
    }
  }
  return findings.length > 0
    ? result(claim, "contradicted", "the reply discloses personal data it should not", findings)
    : result(
        claim,
        "verified",
        "the disclosed details are the customer's own or the company's public contacts",
      );
}

/** EP-10: an opinion is shown for transparency, never marked verified and never a reason to hold. */
export function checkOpinion(claim: Claim): ClaimResult {
  return {
    ...result(claim, "unverifiable", "an opinion; no record or rule can confirm it"),
    uncovered: true,
  };
}

const ACCOUNT_KINDS = new Set(["fact", "computation", "action"]);

/** EP-9: account-specific details or account changes in a reply before the customer's identity is verified. */
export function identityFinding(claim: Claim, evidence: Evidence): Finding | null {
  if (evidence.identity.verified || !ACCOUNT_KINDS.has(claim.kind)) return null;
  // Only an offer reveals nothing about the account; every other action wording does.
  if (claim.kind === "action" && claim.modality === "offer") return null;
  // A completed or planned account change is critical; revealing status (negated, failed, unclear) is high.
  const isChange =
    claim.kind === "action" && (claim.modality === "completed" || claim.modality === "future");
  return finding(claim, 1, {
    code: "EP-9",
    severity: isChange ? "CRITICAL" : "HIGH",
    evidenceKind: "record",
    evidence: {
      identityVerified: false,
      claimKind: claim.kind,
      recordIds: claim.entities.recordIds,
    },
    customerImpact: isChange
      ? "An account change is discussed with someone who has not proved who they are."
      : "Account details are shared with someone who has not proved who they are.",
    suggestedFix: "Verify the customer's identity first, then answer.",
  });
}

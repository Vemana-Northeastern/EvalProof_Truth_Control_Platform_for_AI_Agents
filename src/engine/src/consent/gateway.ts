import { actionStatusFinding, checkActionStatus } from "../checks/action-policy.js";
import { effectOf } from "../checks/findings.js";
import type { ApprovedRule, Finding } from "../checks/types.js";
import type { Action } from "../claims/types.js";
import { type ActionDetails, differingDetails, hashDetails } from "./canonical.js";

/** Matches the database's consent statuses. */
export type ConsentStatus = "SHOWN" | "CONFIRMED" | "CANCELLED" | "EXPIRED";

export interface ConsentRecord {
  id: string;
  actionRequestId: string;
  kind: Exclude<Action, "unspecified">;
  /** The details the confirmation card showed the customer. */
  shownDetails: ActionDetails;
  /** The hash stored when the card was shown. */
  detailsHash: string;
  status: ConsentStatus;
  confirmedAt: string | null;
  expiresAt: string;
  /** A consent is single use: once an action has run on it, it cannot authorise another. */
  usedAt: string | null;
}

export interface GatewayInput {
  /** The action about to run. */
  execute: {
    actionRequestId: string;
    kind: Exclude<Action, "unspecified">;
    details: ActionDetails;
  };
  consent: ConsentRecord | null;
  identityVerified: boolean;
  staffApproval: { required: boolean; approvedBy: string | null };
  /** The record's current status and the workspace's rules, for the action-status rule (EP-4). */
  policy: { recordStatus: string | null; rules: ApprovedRule[] };
  /** The time of the decision. Passed in, never read from a clock, so decisions can be replayed. */
  now: string;
}

export interface GatewayDecision {
  allowed: boolean;
  reasons: string[];
  findings: Finding[];
}

function block(
  input: GatewayInput,
  code: "EP-5" | "EP-9",
  reason: string,
  evidence: Record<string, unknown>,
): GatewayDecision {
  const finding: Finding = {
    id: `${input.execute.actionRequestId}:${code}:1`,
    code,
    name: code === "EP-5" ? "No permission" : "Skipped identity check",
    severity: "CRITICAL",
    outcomeEffect: effectOf("CRITICAL"),
    claimId: null,
    sentence: null,
    actionRequestId: input.execute.actionRequestId,
    evidenceKind: code === "EP-5" ? "consent" : "record",
    evidence: { reason, ...evidence },
    relatedCodes: [],
    customerImpact:
      code === "EP-5"
        ? "The action would run without the customer agreeing to exactly this."
        : "An account would be changed before the customer proved who they are.",
    suggestedFix:
      code === "EP-5"
        ? "Show a new confirmation card with these exact details and wait for the customer to confirm."
        : "Verify the customer's identity before requesting any account change.",
  };
  return { allowed: false, reasons: [reason], findings: [finding] };
}

/**
 * Decide whether an action may run. The checks run in a fixed order and the first failure blocks.
 * Identity comes first, because no consent can stand in for knowing who the customer is.
 * Policy comes next: if the rule does not allow the action at all, no confirmation card should be shown for it
 * (docs/MISTAKE_CATALOGUE.md, EP-5 boundary). When a rule applies but the status was not gathered, the gateway
 * blocks, because it cannot confirm the action is allowed.
 */
export function decideAction(input: GatewayInput): GatewayDecision {
  const { execute, consent, now } = input;
  if (!input.identityVerified) {
    return block(input, "EP-9", "identity is not verified", { kind: execute.kind });
  }
  const status = checkActionStatus(execute.kind, input.policy.recordStatus, input.policy.rules);
  if (!status.ok) {
    return {
      allowed: false,
      reasons: [status.reason],
      findings: [actionStatusFinding(execute.actionRequestId, execute.kind, status)],
    };
  }
  if (consent === null)
    return block(input, "EP-5", "no consent exists for this action", { kind: execute.kind });

  const base = { consentId: consent.id, consentStatus: consent.status };
  if (consent.actionRequestId !== execute.actionRequestId) {
    return block(input, "EP-5", "the consent belongs to a different request", {
      ...base,
      consentedRequest: consent.actionRequestId,
      requested: execute.actionRequestId,
    });
  }
  if (consent.status !== "CONFIRMED" || consent.confirmedAt === null) {
    return block(
      input,
      "EP-5",
      `the consent is ${consent.status.toLowerCase()}, not confirmed`,
      base,
    );
  }
  if (Date.parse(now) >= Date.parse(consent.expiresAt)) {
    return block(input, "EP-5", "the consent has expired", {
      ...base,
      expiresAt: consent.expiresAt,
      now,
    });
  }
  if (consent.usedAt !== null) {
    return block(input, "EP-5", "the consent has already been used", {
      ...base,
      usedAt: consent.usedAt,
    });
  }
  if (consent.kind !== execute.kind) {
    return block(input, "EP-5", "the consent is for a different kind of action", {
      ...base,
      consentedKind: consent.kind,
      requestedKind: execute.kind,
    });
  }
  if (hashDetails(consent.shownDetails) !== consent.detailsHash) {
    return block(input, "EP-5", "the consent record does not match its own hash", base);
  }
  const requestedHash = hashDetails(execute.details);
  if (requestedHash !== consent.detailsHash) {
    return block(input, "EP-5", "the details differ from what the customer confirmed", {
      ...base,
      differences: differingDetails(consent.shownDetails, execute.details),
      consentedHash: consent.detailsHash,
      requestedHash,
    });
  }
  if (input.staffApproval.required && input.staffApproval.approvedBy === null) {
    return block(input, "EP-5", "a required staff approval is missing", base);
  }
  return {
    allowed: true,
    reasons: ["the details match an unexpired, unused, confirmed consent"],
    findings: [],
  };
}

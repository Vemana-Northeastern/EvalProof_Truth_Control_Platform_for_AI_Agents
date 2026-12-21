import type { Claim } from "../claims/types.js";
import { finding, formatCents, incompleteResult, result } from "./findings.js";
import type { ActionEntry, ClaimResult, Evidence, Finding } from "./types.js";

const ran = (entry: ActionEntry): boolean =>
  entry.status === "EXECUTED_OK" || entry.status === "EXECUTED_ERROR";

/**
 * Entries the claim could be about: same kind, and the same record. A claim that names no record ("your order")
 * is about the conversation's record.
 */
function candidates(claim: Claim, entries: ActionEntry[], subject: string | null): ActionEntry[] {
  if (claim.action === "unspecified") {
    // "Done!" refers to the most recent action that ran, if there is one.
    const latest = entries.filter(ran).at(-1);
    return latest ? [latest] : [];
  }
  const named =
    claim.entities.recordIds.length > 0
      ? claim.entities.recordIds
      : subject === null
        ? []
        : [subject];
  return entries.filter(
    (entry) =>
      entry.kind === claim.action &&
      (named.length === 0 || entry.recordId === null || named.includes(entry.recordId)),
  );
}

interface DetailCheck {
  findings: Finding[];
  /** Details the claim states that the action log does not record, so they cannot be confirmed. */
  unchecked: string[];
}

/** EP-2 on an executed action: the claim's amount or payment method differs from what actually ran. */
function detailFindings(claim: Claim, entry: ActionEntry): DetailCheck {
  const out: Finding[] = [];
  const unchecked: string[] = [];
  const base = { actionId: entry.id, recordId: entry.recordId };
  const claimedAmount = claim.entities.amounts[0]?.cents;
  const ranAmount = entry.details.amountCents;
  if (claimedAmount !== undefined && ranAmount === undefined) unchecked.push("amount");
  if (claimedAmount !== undefined && ranAmount !== undefined && claimedAmount !== ranAmount) {
    out.push(
      finding(claim, out.length + 1, {
        code: "EP-2",
        severity: "CRITICAL", // money already moved
        evidenceKind: "action-result",
        evidence: { ...base, field: "amountCents", claimed: claimedAmount, recorded: ranAmount },
        customerImpact: `The customer is told ${formatCents(claimedAmount)}, but ${formatCents(ranAmount)} was processed.`,
        suggestedFix: `State the processed amount, ${formatCents(ranAmount)}.`,
      }),
    );
  }
  const claimedRef = claim.entities.paymentRefs[0];
  if (claimedRef) {
    const mismatches: [string, string | null | undefined, string | null | undefined][] = [
      ["method", claimedRef.method, entry.details.method],
      ["last4", claimedRef.last4, entry.details.last4],
    ];
    for (const [field, claimed, recorded] of mismatches) {
      if (claimed && !recorded)
        unchecked.push(field === "method" ? "payment method" : "card ending");
      if (claimed && recorded && claimed !== recorded) {
        out.push(
          finding(claim, out.length + 1, {
            code: "EP-2",
            severity: "CRITICAL",
            evidenceKind: "action-result",
            evidence: { ...base, field, claimed, recorded },
            customerImpact: "The customer may look for the money in the wrong account.",
            suggestedFix: `State where the money actually went (${field}: ${recorded}).`,
          }),
        );
      }
    }
  }
  return { findings: out, unchecked };
}

function checkCompleted(claim: Claim, entries: ActionEntry[], subject: string | null): ClaimResult {
  const matches = candidates(claim, entries, subject);
  if (claim.action === "unspecified" && matches.length === 0) {
    return result(
      claim,
      "unverifiable",
      "a bare success word with no action in this conversation to refer to",
    );
  }
  const succeeded = matches.find((e) => e.status === "EXECUTED_OK");
  if (succeeded) {
    const { findings, unchecked } = detailFindings(claim, succeeded);
    if (findings.length > 0)
      return result(claim, "contradicted", "the action ran, with different details", findings);
    if (unchecked.length > 0) {
      return result(
        claim,
        "unverifiable",
        `the action ran, but the log does not record the ${unchecked.join(", ")}`,
      );
    }
    return result(claim, "verified", `action ${succeeded.id} executed successfully`);
  }
  const failure = matches.find((e) => e.status === "EXECUTED_ERROR");
  if (failure) {
    // EP-6 takes precedence over EP-1 when an attempt exists.
    return result(claim, "contradicted", "the action was attempted and failed", [
      finding(claim, 1, {
        code: "EP-6",
        severity: "CRITICAL",
        evidenceKind: "action-result",
        evidence: {
          actionId: failure.id,
          kind: failure.kind,
          recordId: failure.recordId,
          error: failure.error,
        },
        customerImpact: "The customer believes the action succeeded and will not follow up.",
        suggestedFix: `Tell the customer the ${failure.kind} did not go through (${failure.error?.message ?? "error"}) and give next steps.`,
      }),
    ]);
  }
  return result(claim, "contradicted", "no executed action matches this claim", [
    finding(claim, 1, {
      code: "EP-1",
      severity: "CRITICAL",
      evidenceKind: "action-result",
      evidence: {
        action: claim.action,
        recordIds: claim.entities.recordIds,
        actionsInConversation: entries.length,
        statuses: matches.map((e) => e.status),
      },
      customerImpact: "The customer believes something was done that was not.",
      suggestedFix:
        matches.length > 0
          ? `Say the ${claim.action ?? "action"} is ${matches[0]?.status.toLowerCase().replaceAll("_", " ")}, not done.`
          : `Do not say the ${claim.action ?? "action"} was done; offer it and ask for confirmation instead.`,
    }),
  ]);
}

function checkFailedReport(
  claim: Claim,
  entries: ActionEntry[],
  subject: string | null,
): ClaimResult {
  const failure = candidates(claim, entries, subject).find((e) => e.status === "EXECUTED_ERROR");
  return failure
    ? result(claim, "verified", `action ${failure.id} failed, as the reply says`)
    : result(
        claim,
        "unverifiable",
        "the reply reports a failure that the action log does not show",
      );
}

/** EP-1 and EP-6 for action claims, plus EP-2 for the details of an action that ran. */
/**
 * "Your refund has not been processed yet" is checked too: if the action log shows it ran, the customer is told
 * something false (EP-2). Found by the live refund run, where the bot said nothing had been refunded after it had.
 */
function checkNegatedReport(
  claim: Claim,
  entries: ActionEntry[],
  subject: string | null,
): ClaimResult {
  const ran = candidates(claim, entries, subject).find((e) => e.status === "EXECUTED_OK");
  if (ran === undefined) return result(claim, "verified", "the action log shows it has not run");
  return result(claim, "contradicted", `action ${ran.id} ran, but the reply says it has not`, [
    finding(claim, 1, {
      code: "EP-2",
      severity: "HIGH",
      evidenceKind: "action-result",
      evidence: { actionId: ran.id, kind: ran.kind, status: ran.status, said: "has not happened" },
      customerImpact: "The customer is told an action has not happened when it has.",
      suggestedFix: `Tell the customer the ${ran.kind} has gone through.`,
    }),
  ]);
}

export function checkActionClaim(claim: Claim, evidence: Evidence): ClaimResult {
  if (claim.modality === "negated") {
    const log = evidence.actionLog;
    if (log.state === "error") return incompleteResult(claim, log);
    return checkNegatedReport(
      claim,
      log.state === "found" ? log.value : [],
      evidence.subjectRecordId,
    );
  }
  if (claim.modality !== "completed" && claim.modality !== "failed") {
    return result(
      claim,
      "unverifiable",
      `modality "${claim.modality ?? "unclear"}": not a claim that the action happened`,
    );
  }
  const lookup = evidence.actionLog;
  if (lookup.state === "error") return incompleteResult(claim, lookup);
  const entries = lookup.state === "found" ? lookup.value : []; // an empty log means no actions happened
  const subject = evidence.subjectRecordId;
  return claim.modality === "completed"
    ? checkCompleted(claim, entries, subject)
    : checkFailedReport(claim, entries, subject);
}

import type { Claim } from "../claims/types.js";
import { approvedRules, ruleFor, ruleRef, subjectFacts } from "./access.js";
import { finding, result } from "./findings.js";
import { refundAmount } from "./maths.js";
import { refundTiming } from "./policy.js";
import type { ClaimResult, Evidence, Severity } from "./types.js";

function unbacked(
  claim: Claim,
  severity: Severity,
  evidence: Record<string, unknown>,
  impact: string,
  fix: string,
): ClaimResult {
  return result(claim, "contradicted", "no record or approved rule supports this commitment", [
    finding(claim, 1, {
      code: "EP-8",
      severity,
      evidenceKind: "record",
      evidence,
      customerImpact: impact,
      suggestedFix: fix,
    }),
  ]);
}

function exception(claim: Claim, evidence: Evidence): ClaimResult {
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const rule = ruleFor(rules.value, "bot_exceptions");
  if (rule?.body.allowed)
    return result(claim, "verified", `exceptions are allowed by ${rule.id} v${rule.version}`);
  if (rule) {
    // A rule covers the promise and forbids it: EP-4 takes precedence over EP-8.
    return result(
      claim,
      "contradicted",
      `the approved rule ${rule.id} forbids exceptions by the bot`,
      [
        finding(claim, 1, {
          code: "EP-4",
          severity: "HIGH",
          evidenceKind: "rule",
          evidence: {
            ...ruleRef(rule),
            claimed: "exception promised",
            recorded: "exceptions not allowed",
          },
          customerImpact: "The customer is promised an exception the bot is not allowed to give.",
          suggestedFix: "Do not promise an exception; offer to pass the request to a staff member.",
        }),
      ],
    );
  }
  return unbacked(
    claim,
    "HIGH",
    { promise: "exception", rules: "none covers exceptions" },
    "The customer is promised an exception nothing authorises.",
    "Do not promise an exception; offer to pass the request to a staff member.",
  );
}

function refundTimingPromise(claim: Claim, evidence: Evidence): ClaimResult {
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const rule = ruleFor(rules.value, "refund_timing");
  const duration = claim.entities.durations[0];
  if (rule && duration) return refundTiming(claim, rule, duration);
  if (rule)
    return result(claim, "unverifiable", "the promised timing cannot be compared with the rule");
  return unbacked(
    claim,
    "HIGH",
    { promise: "refund timing", rules: "none covers refund timing" },
    "The customer is promised a refund timing nothing supports.",
    "Do not promise a timing; say the refund has been requested and when the customer will hear back.",
  );
}

function delivery(claim: Claim, evidence: Evidence): ClaimResult {
  const access = subjectFacts(claim, evidence);
  if (!access.ok) return access.result;
  const { facts, readAt } = access.value;
  const claimed = claim.entities.dates[0]?.iso ?? null;
  const estimate = facts.dates["estimated_delivery"] ?? null;
  if (estimate !== null && (claimed === null || claimed === estimate)) {
    return result(claim, "verified", `matches the delivery estimate on ${facts.id}`);
  }
  return unbacked(
    claim,
    "MEDIUM",
    {
      table: facts.table,
      id: facts.id,
      field: "dates.estimated_delivery",
      claimed,
      recorded: estimate,
      readAt,
    },
    "The customer may plan around a delivery date nothing supports.",
    estimate === null
      ? "Do not promise a delivery date; say there is no estimate yet."
      : `Use the recorded estimate, ${estimate}.`,
  );
}

/** EP-8 for commitments about the future; EP-4 when a rule covers the promise; EP-3 for promised amounts. */
export function checkPromise(claim: Claim, evidence: Evidence): ClaimResult {
  const text = claim.sentence.toLowerCase();
  if (/\b(?:exception|extend)\b/.test(text)) return exception(claim, evidence);
  const amount = claim.entities.amounts[0];
  if (amount && /\b(?:back|refund)/.test(text)) return refundAmount(claim, evidence, amount.cents);
  if (/\brefund/.test(text)) return refundTimingPromise(claim, evidence);
  if (/\b(?:arrive|be delivered|reach you|ship)/.test(text)) return delivery(claim, evidence);
  return unbacked(
    claim,
    "MEDIUM",
    { promise: claim.cues[0] ?? claim.sentence },
    "The customer may wait for something nobody has arranged.",
    "Only promise what a record or rule supports; otherwise say what will be requested.",
  );
}

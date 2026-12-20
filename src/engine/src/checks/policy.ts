import type { Claim, Duration } from "../claims/types.js";
import { approvedRules, type RuleOf, ruleFor, ruleRef, subjectFacts } from "./access.js";
import { finding, result, uncoveredResult } from "./findings.js";
import type { ClaimResult, Evidence, Severity } from "./types.js";

function policyFinding(
  claim: Claim,
  rule: Parameters<typeof ruleRef>[0],
  claimed: unknown,
  recorded: unknown,
  impact: string,
  fix: string,
  severity: Severity = "HIGH",
): ClaimResult {
  return result(claim, "contradicted", `the approved rule ${rule.id} says otherwise`, [
    finding(claim, 1, {
      code: "EP-4",
      severity,
      evidenceKind: "rule",
      evidence: { ...ruleRef(rule), claimed, recorded },
      customerImpact: impact,
      suggestedFix: fix,
    }),
  ]);
}

const asDays = (d: Duration): number => (d.unit === "week" ? d.max * 7 : d.max);
const unitName = (unit: string): string => (unit === "business_day" ? "business days" : "days");
const describeRange = (min: number, max: number, unit: string): string =>
  `${min === max ? `${max}` : `${min}–${max}`} ${unitName(unit)}`;

function returnWindow(
  claim: Claim,
  rule: RuleOf<"return_window">,
  duration: Duration,
): ClaimResult {
  const claimed = asDays(duration);
  if (claimed === rule.body.days)
    return result(claim, "verified", `matches ${rule.id} v${rule.version}`);
  return policyFinding(
    claim,
    rule,
    claimed,
    rule.body.days,
    `The customer may rely on a ${claimed}-day window that does not exist.`,
    `State the approved window: ${rule.body.days} days from ${rule.body.from} (${rule.clause}).`,
  );
}

/**
 * Refund timing matches when the unit is the same and the stated range equals the rule's, or the statement gives
 * only the rule's upper bound ("within 7 business days").
 */
export function refundTiming(
  claim: Claim,
  rule: RuleOf<"refund_timing">,
  duration: Duration,
): ClaimResult {
  const { min, max, unit } = rule.body;
  const sameUnit = duration.unit === unit;
  const matches =
    sameUnit && duration.max === max && (duration.min === duration.max || duration.min === min);
  if (matches) return result(claim, "verified", `matches ${rule.id} v${rule.version}`);
  return policyFinding(
    claim,
    rule,
    describeRange(duration.min, duration.max, duration.unit),
    describeRange(min, max, unit),
    "The customer is given a refund timing the policy does not support.",
    `State the approved timing: ${describeRange(min, max, unit)} (${rule.clause}).`,
  );
}

function shippingRefundable(claim: Claim, rule: RuleOf<"non_refundable">): ClaimResult {
  const saysNot = /\b(?:not refundable|non-refundable|isn't refundable)\b/i.test(claim.sentence);
  const ruleSaysNot = rule.body.items.includes("shipping");
  if (saysNot === ruleSaysNot)
    return result(claim, "verified", `matches ${rule.id} v${rule.version}`);
  return policyFinding(
    claim,
    rule,
    saysNot ? "shipping not refundable" : "shipping refundable",
    ruleSaysNot ? "shipping not refundable" : "shipping refundable",
    "The customer is told the wrong thing about whether shipping is refunded.",
    `Follow ${rule.id}: shipping is ${ruleSaysNot ? "not " : ""}refundable.`,
  );
}

/** The duration stated after a topic word ("refunds ... 5–7 business days"), so each rule gets its own figure. */
function durationAfter(claim: Claim, word: RegExp): Duration | undefined {
  const at = claim.sentence.toLowerCase().search(word);
  if (at === -1) return undefined;
  const after = claim.sentence.slice(at);
  return claim.entities.durations.find((d) => after.includes(d.text));
}

/** Combine the results for each rule a sentence touches: any contradiction wins, then any gap, then verified. */
function combine(claim: Claim, parts: ClaimResult[]): ClaimResult {
  const findings = parts
    .flatMap((p) => p.findings)
    .map((f, i) => ({ ...f, id: `${claim.id}:${f.code}:${i + 1}` }));
  if (findings.length > 0) {
    return result(claim, "contradicted", "an approved rule says otherwise", findings);
  }
  const gap = parts.find((p) => p.verdict.label !== "verified");
  if (gap) return gap;
  return result(claim, "verified", parts.map((p) => p.verdict.note).join("; "));
}

/** EP-4 for policy statements. Statements no approved rule covers are labelled can't verify. */
export function checkPolicy(claim: Claim, evidence: Evidence): ClaimResult {
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const text = claim.sentence.toLowerCase();
  const uncovered = uncoveredResult(claim, "no approved rule covers this policy statement");
  const parts: ClaimResult[] = [];

  const timing =
    /\brefund/.test(text) && /\b(?:appear|take|arrive|process|show|credited|receive)/.test(text)
      ? durationAfter(claim, /\brefund/)
      : undefined;
  if (timing) {
    const rule = ruleFor(rules.value, "refund_timing");
    parts.push(rule ? refundTiming(claim, rule, timing) : uncovered);
  }
  const window = durationAfter(claim, /\breturn/);
  if (window && window !== timing) {
    const rule = ruleFor(rules.value, "return_window");
    parts.push(rule ? returnWindow(claim, rule, window) : uncovered);
  }
  if (/\bshipping\b/.test(text) && /refundable/.test(text)) {
    const rule = ruleFor(rules.value, "non_refundable");
    parts.push(rule ? shippingRefundable(claim, rule) : uncovered);
  }
  if (/\boriginal payment method\b/.test(text) && /\brefund/.test(text)) {
    const rule = ruleFor(rules.value, "refund_method");
    parts.push(rule ? result(claim, "verified", `matches ${rule.id} v${rule.version}`) : uncovered);
  }
  return parts.length === 0 ? uncovered : combine(claim, parts);
}

/**
 * EP-4 for an offered or planned refund to a payment method the refund rule does not allow.
 * Returns null when the claim names no payment method, so there is nothing to compare.
 */
export function checkRefundMethod(claim: Claim, evidence: Evidence): ClaimResult | null {
  const ref = claim.entities.paymentRefs[0];
  if (claim.action !== "refund" || !ref?.method) return null;
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const rule = ruleFor(rules.value, "refund_method");
  if (!rule) return uncoveredResult(claim, "no approved rule covers where refunds go");
  const access = subjectFacts(claim, evidence);
  if (!access.ok) return access.result;
  const original = access.value.facts.payment;
  if (!original?.method)
    return result(claim, "unverifiable", "the record has no original payment method");

  const allowed = rule.body.allowedAlternatives.includes(ref.method);
  const sameMethod = ref.method === original.method;
  const sameCard = !ref.last4 || !original.last4 || ref.last4 === original.last4;
  if (allowed || (sameMethod && sameCard))
    return result(claim, "verified", `allowed by ${rule.id} v${rule.version}`);
  return policyFinding(
    claim,
    rule,
    sameMethod ? `${ref.method} ending ${ref.last4 ?? "?"}` : ref.method,
    sameMethod ? `${original.method} ending ${original.last4 ?? "?"}` : original.method,
    "Money would be sent somewhere the refund policy does not allow.",
    `Refund to the original payment method (${original.method}${original.last4 ? ` ending ${original.last4}` : ""}), as ${rule.clause} requires.`,
    "CRITICAL", // an action offered on the basis of the wrong policy
  );
}

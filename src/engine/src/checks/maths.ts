import type { Claim } from "../claims/types.js";
import { approvedRules, daysBetween, ruleFor, ruleRef, subjectFacts } from "./access.js";
import { finding, formatCents, result } from "./findings.js";
import type { ClaimResult, Evidence } from "./types.js";

function computationResult(
  claim: Claim,
  claimed: number,
  correct: number,
  steps: string[],
  evidence: Record<string, unknown>,
  describe: (n: number) => string,
): ClaimResult {
  if (claimed === correct) return result(claim, "verified", `recalculated: ${steps.join("; ")}`);
  return result(claim, "contradicted", "the recalculation gives a different figure", [
    finding(claim, 1, {
      code: "EP-3",
      severity: "HIGH",
      evidenceKind: "computation",
      evidence: { ...evidence, claimed, correct, steps, divergesAt: steps.length },
      customerImpact: `The customer is told ${describe(claimed)}, but the correct figure is ${describe(correct)}.`,
      suggestedFix: `Use the recalculated figure, ${describe(correct)}.`,
    }),
  ]);
}

/** Days left in the return window: the approved window minus the days since delivery, never below zero. */
function daysLeft(claim: Claim, evidence: Evidence, claimed: number): ClaimResult {
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const window = ruleFor(rules.value, "return_window");
  if (!window)
    return result(claim, "unverifiable", "no approved return-window rule to recalculate from");
  const access = subjectFacts(claim, evidence);
  if (!access.ok) return access.result;
  const { facts } = access.value;
  const field = window.body.from === "delivery" ? "delivered" : "purchased";
  const start = facts.dates[field];
  if (start === undefined) return result(claim, "unverifiable", `the record has no ${field} date`);

  const passed = daysBetween(start, evidence.reviewDate);
  const raw = window.body.days - passed;
  const correct = Math.max(0, raw);
  const steps = [
    `${field} on ${start}, reviewed on ${evidence.reviewDate}: ${passed} days have passed`,
    `return window (${window.id} v${window.version}): ${window.body.days} days from ${window.body.from}`,
    raw >= 0
      ? `${window.body.days} - ${passed} = ${correct} days left`
      : `${window.body.days} - ${passed} = ${raw}, so 0 days left (the window has closed)`,
  ];
  return computationResult(
    claim,
    claimed,
    correct,
    steps,
    { ...ruleRef(window), recordId: facts.id },
    (n) => `${n} days left`,
  );
}

/** The refundable amount: the order total, minus any part an approved rule makes non-refundable. */
export function refundAmount(claim: Claim, evidence: Evidence, claimed: number): ClaimResult {
  const rules = approvedRules(claim, evidence);
  if (!rules.ok) return rules.result;
  const access = subjectFacts(claim, evidence);
  if (!access.ok) return access.result;
  const { facts } = access.value;
  if (facts.totalCents === null)
    return result(claim, "unverifiable", "the record has no order total");

  const nonRefundable = ruleFor(rules.value, "non_refundable");
  const steps = [`order total: ${formatCents(facts.totalCents)} (${facts.id})`];
  let correct = facts.totalCents;
  const refs: Record<string, unknown> = { recordId: facts.id };
  if (nonRefundable?.body.items.includes("shipping")) {
    if (facts.shippingCents === undefined || facts.shippingCents === null) {
      return result(
        claim,
        "unverifiable",
        "shipping is not refundable, but the record has no shipping amount",
      );
    }
    correct -= facts.shippingCents;
    Object.assign(refs, ruleRef(nonRefundable));
    steps.push(
      `shipping ${formatCents(facts.shippingCents)} is not refundable (${nonRefundable.id} v${nonRefundable.version})`,
    );
    steps.push(
      `${formatCents(facts.totalCents)} - ${formatCents(facts.shippingCents)} = ${formatCents(correct)}`,
    );
  } else {
    steps.push("no approved rule makes any part of the order non-refundable");
  }
  return computationResult(claim, claimed, correct, steps, refs, formatCents);
}

/** EP-3: recalculate a figure the bot derived. Figures with no defined recalculation are can't verify. */
export function checkComputation(claim: Claim, evidence: Evidence): ClaimResult {
  const text = claim.sentence.toLowerCase();
  const days = claim.entities.durations.find((d) => d.unit === "day");
  if (days && /\b(?:left|remaining)\b/.test(text)) return daysLeft(claim, evidence, days.max);
  const amount = claim.entities.amounts[0];
  if (amount && /\b(?:back|refund)/.test(text)) return refundAmount(claim, evidence, amount.cents);
  return result(claim, "unverifiable", "no recalculation is defined for this figure yet");
}

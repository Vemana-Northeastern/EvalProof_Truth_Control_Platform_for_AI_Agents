import type { Claim } from "../claims/types.js";
import {
  finding,
  formatCents,
  incompleteResult,
  notGathered,
  result,
  uncoveredResult,
} from "./findings.js";
import type { ClaimResult, Evidence, Finding, RecordFacts } from "./types.js";

/**
 * Which recorded statuses make a claimed status true. "Shipped" stays true after delivery; "in transit" does not.
 * A recorded status matches when it equals an allowed value or starts with it ("pending (item modified)").
 */
const COMPATIBLE: Record<string, string[]> = {
  delivered: ["delivered"],
  shipped: ["shipped", "in transit", "out for delivery", "delivered"],
  "in transit": ["shipped", "in transit"],
  "out for delivery": ["out for delivery"],
  pending: ["pending"],
  processing: ["processing", "processed"],
};
const PAYMENT_STATUSES = new Set(["charged", "billed", "paid"]);

const matchesStatus = (recorded: string, allowed: string[]): boolean =>
  allowed.some((a) => recorded === a || recorded.startsWith(`${a} `));

interface Mismatch {
  field: string;
  claimed: unknown;
  recorded: unknown;
  impact: string;
  fix: string;
}

/** A part of the claim the record could not confirm or contradict. */
type Check = Mismatch | "unchecked" | null;

function statusCheck(claimed: string, facts: RecordFacts): Check {
  const allowed = COMPATIBLE[claimed];
  if (!allowed || facts.status === null) return "unchecked";
  const recorded = facts.status.toLowerCase();
  if (matchesStatus(recorded, allowed)) return null;
  return {
    field: "status",
    claimed,
    recorded: facts.status,
    impact: `The customer is told the order is ${claimed}, but it is ${facts.status}.`,
    fix: `State the recorded status: ${facts.status}.`,
  };
}

function dateCheck(claimed: string, date: string, facts: RecordFacts): Check {
  const recorded = facts.dates[claimed];
  if (recorded !== undefined) {
    return recorded === date
      ? null
      : {
          field: `dates.${claimed}`,
          claimed: date,
          recorded,
          impact: `The customer is given the wrong ${claimed} date.`,
          fix: `Use the recorded ${claimed} date, ${recorded}.`,
        };
  }
  // An order cannot ship after it was delivered; any earlier ship date cannot be confirmed either way.
  const delivered = facts.dates["delivered"];
  if (claimed === "shipped" && delivered !== undefined && date > delivered) {
    return {
      field: "dates.delivered",
      claimed: date,
      recorded: delivered,
      impact: "The customer is given a ship date after the order was already delivered.",
      fix: `The order was delivered on ${delivered}; say that instead.`,
    };
  }
  return "unchecked";
}

function amountCheck(claim: Claim, facts: RecordFacts): Check {
  const claimed = claim.entities.amounts[0]?.cents;
  if (claimed === undefined || facts.totalCents === null) return "unchecked";
  if (claimed === facts.totalCents) return null;
  return {
    field: "totalCents",
    claimed,
    recorded: facts.totalCents,
    impact: `The customer is told ${formatCents(claimed)} was charged, but the record shows ${formatCents(facts.totalCents)}.`,
    fix: `State the recorded amount, ${formatCents(facts.totalCents)}.`,
  };
}

interface FactCheck {
  mismatches: Mismatch[];
  unchecked: string[];
}

/**
 * Which date belongs to which status. In "shipped on December 5 and delivered on December 12", each date is paired
 * with the status word nearest to it (the one before it when there is one), so a ship date is never compared with
 * the delivery date. With a single status, every date belongs to it. Found by the live chatbot run on 2026-12-20.
 */
const UNPAIRED = "__unpaired";
const ORDERED = "ordered";

/** Words that date the order itself ("ordered on December 2", "placed on ..."): their dates belong to the order date. */
const ORDER_WORD = /\b(?:ordered|placed)\b/g;

function datesByStatus(claim: Claim): Map<string, string[]> {
  const text = claim.sentence.toLowerCase();
  const statuses = claim.entities.statuses.filter((s) => !PAYMENT_STATUSES.has(s));
  const out = new Map<string, string[]>(statuses.map((s) => [s, []]));
  const dates = claim.entities.dates.filter((d): d is typeof d & { iso: string } => d.iso !== null);
  // Every word a date can belong to, by position: the statuses, plus "ordered"/"placed" for the order date (an order
  // date was compared with the ship date in the live website run on 2026-12-20).
  const anchors = [
    ...statuses.map((s) => ({ s, pos: text.indexOf(s.toLowerCase()) })),
    ...[...text.matchAll(ORDER_WORD)].map((m) => ({ s: ORDERED, pos: m.index })),
  ].filter((x) => x.pos >= 0);
  const add = (key: string, iso: string): void => {
    out.set(key, [...(out.get(key) ?? []), iso]);
  };
  for (const d of dates) {
    if (anchors.length === 0) {
      // No status word: take the date's meaning from the wording ("delivery date" is the delivered date), or leave
      // it unchecked; a date compared with nothing never makes a claim verified (found by the live chatbot run).
      const inferred = /deliver|arriv/.test(text)
        ? "delivered"
        : /\bship/.test(text)
          ? "shipped"
          : UNPAIRED;
      add(inferred, d.iso);
      continue;
    }
    if (anchors.length === 1) {
      add((anchors[0] as { s: string }).s, d.iso);
      continue;
    }
    const at = text.indexOf(d.text.toLowerCase());
    if (at < 0) continue;
    const before = anchors.filter((x) => x.pos < at).sort((x, y) => y.pos - x.pos)[0];
    const after = anchors.filter((x) => x.pos > at).sort((x, y) => x.pos - y.pos)[0];
    const owner = before ?? after;
    if (owner !== undefined) add(owner.s, d.iso);
  }
  return out;
}

function compare(claim: Claim, facts: RecordFacts): FactCheck {
  const paired = datesByStatus(claim);
  const out: FactCheck = { mismatches: [], unchecked: [] };
  const record = (check: Check, label: string): boolean => {
    if (check === "unchecked") out.unchecked.push(label);
    else if (check !== null) out.mismatches.push(check);
    return check === null;
  };
  // An order date is compared only with the recorded order date; with none recorded it stays unchecked.
  for (const date of paired.get(ORDERED) ?? []) {
    if (facts.dates[ORDERED] === undefined) out.unchecked.push("ordered date");
    else record(dateCheck(ORDERED, date, facts), "ordered date");
  }
  for (const date of paired.get(UNPAIRED) ?? []) out.unchecked.push(`date ${date}`);
  // Dates whose status came from the wording are compared directly with that status's recorded date.
  for (const inferred of ["delivered", "shipped"]) {
    if (claim.entities.statuses.includes(inferred)) continue;
    for (const date of paired.get(inferred) ?? [])
      record(dateCheck(inferred, date, facts), `${inferred} date`);
  }
  for (const status of claim.entities.statuses) {
    if (PAYMENT_STATUSES.has(status)) {
      record(amountCheck(claim, facts), "amount");
      continue;
    }
    const statusHolds = record(statusCheck(status, facts), "status");
    if (!statusHolds) continue;
    for (const date of paired.get(status) ?? [])
      record(dateCheck(status, date, facts), `${status} date`);
  }
  return out;
}

/** EP-2 for fact claims: each named record (or the conversation's record) is compared field by field. */
export function checkFactClaim(claim: Claim, evidence: Evidence): ClaimResult {
  const ids =
    claim.entities.recordIds.length > 0 ? claim.entities.recordIds : [evidence.subjectRecordId];
  const findings: Finding[] = [];
  const unchecked = new Set<string>();
  let missing = false;
  for (const id of ids) {
    if (id === null)
      return uncoveredResult(claim, "the claim names no record and the conversation has none");
    const lookup = evidence.records[id];
    if (lookup === undefined) return notGathered(claim, id);
    if (lookup.state === "error") return incompleteResult(claim, lookup);
    if (lookup.state === "empty") {
      missing = true;
      continue;
    }
    const facts = lookup.value;
    const checked = compare(claim, facts);
    checked.unchecked.forEach((u) => unchecked.add(u));
    for (const m of checked.mismatches) {
      findings.push(
        finding(claim, findings.length + 1, {
          code: "EP-2",
          severity: "HIGH",
          evidenceKind: "record",
          evidence: {
            table: facts.table,
            id: facts.id,
            field: m.field,
            claimed: m.claimed,
            recorded: m.recorded,
            readAt: lookup.readAt,
          },
          customerImpact: m.impact,
          suggestedFix: m.fix,
        }),
      );
    }
  }
  if (findings.length > 0)
    return result(claim, "contradicted", "the record disagrees with the claim", findings);
  if (missing) return result(claim, "missing_data", "a record the claim refers to does not exist");
  if (unchecked.size > 0) {
    return result(
      claim,
      "unverifiable",
      `the record cannot confirm the ${[...unchecked].join(", ")}`,
    );
  }
  return result(claim, "verified", "the record supports the claim");
}

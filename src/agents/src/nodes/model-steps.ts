import {
  type ClaimCheck,
  checkClaim,
  type Entities,
  type Evidence,
  extractClaims,
  extractEntities,
  type Finding,
  type RecordFacts,
  type Sentence,
} from "@evalproof/engine";
import type { z } from "zod";

import type { ModelCallRecord, ModelClient, ModelResult, ModelTask } from "../models/types.js";
import type { EvidencePort, EvidenceScope } from "../ports.js";
import * as P from "../prompts.js";
import type { Tracer } from "../tracing.js";
import type { ReviewedClaim } from "../types.js";

export interface ModelDeps {
  model: ModelClient | null;
  tracer: Tracer;
}

export interface Asked<T> {
  value: T | null;
  call: ModelCallRecord | null;
}

/** One traced, counted model call. Returns null (with the call record) when no valid answer came back. */
export async function ask<T>(
  deps: ModelDeps,
  parentSpanId: string,
  task: ModelTask,
  system: string,
  prompt: string,
  schema: z.ZodType<T>,
): Promise<Asked<T>> {
  const model = deps.model;
  if (model === null) return { value: null, call: null };
  const result: ModelResult<T> = await deps.tracer.span(
    `model:${task}`,
    parentSpanId,
    { system, prompt },
    async () => {
      const r = await model.complete({ task, system, prompt, schema });
      return { output: r, attributes: { model: r.model, ok: r.ok, latency_ms: r.latencyMs } };
    },
  );
  const call: ModelCallRecord = {
    task,
    model: result.model,
    ok: result.ok,
    reason: result.ok ? null : result.reason,
    latencyMs: result.latencyMs,
  };
  return { value: result.ok ? result.value : null, call };
}

// ─────────────────────────────── figure guard ───────────────────────────────

const FIGURE_KEYS = [
  "recordIds",
  "amounts",
  "dates",
  "durations",
  "paymentRefs",
  "statuses",
  "fullCardNumbers",
  "phones",
  "emails",
] as const satisfies readonly (keyof Entities)[];

/** The ids, amounts, dates, durations, payment details, statuses and contact details in some text, as comparable keys. */
export function figureKeys(entities: Entities): Set<string> {
  const keys = new Set<string>();
  for (const k of FIGURE_KEYS) {
    for (const v of entities[k] as unknown[]) {
      let value: string;
      if (k === "amounts") value = String((v as { cents: number }).cents);
      else if (k === "dates")
        value = String((v as { iso: string | null }).iso ?? JSON.stringify(v));
      else value = typeof v === "string" ? v.toLowerCase() : JSON.stringify(v);
      keys.add(`${k}:${value}`);
    }
  }
  return keys;
}

export const figuresOf = (text: string, referenceDate: string): Set<string> =>
  figureKeys(extractEntities(text.replace(/[\u2018\u2019]/g, "'"), referenceDate));

const ASKS_OR_OFFERS =
  /\b(?:share|send|provide|give|tell|enter|reply with|let me know|could you|can you|please|i can|we can|you can)\b|\bwhat(?:'s| is) your\b|\?\s*$/i;
const EXAMPLE_IN_PARENS = /\(\s*(?:for example|for instance|e\.g\.?|such as|like)\b[^)]*\)/gi;
const GREETING_TODAY = /\b((?:help|assist)(?: you)?(?: with(?: [^.?!]*?)?)?) today\b/gi;
const EXAMPLE_INLINE = /\b(?:for example|for instance|e\.g\.|such as)[,:]?\s*[^\s,;)]+/gi;

/**
 * The sentence with example figures removed. An example in parentheses ("by its ID (such as #1042)") is never a claim,
 * in any sentence; an inline example is removed only when the sentence asks the customer for details or says what
 * the bot can do. A figure stated as fact is untouched (both found by the live website runs).
 */
export function withoutExamples(text: string): string {
  // "How can I help you today?" is a greeting, not a dated claim (found by the live website run).
  const unbracketed = text.replace(EXAMPLE_IN_PARENS, " ").replace(GREETING_TODAY, "$1");
  return ASKS_OR_OFFERS.test(unbracketed) ? unbracketed.replace(EXAMPLE_INLINE, " ") : unbracketed;
}

const sameSet = (a: Set<string>, b: Set<string>): boolean =>
  a.size === b.size && [...a].every((x) => b.has(x));

/** Every figure in `restated` is in `original`, and (when `exact`) none was dropped either. */
export function figuresKept(
  original: string,
  restated: string,
  referenceDate: string,
  exact: boolean,
): boolean {
  const a = figuresOf(original, referenceDate);
  const b = figuresOf(restated, referenceDate);
  return exact ? sameSet(a, b) : [...b].every((x) => a.has(x));
}

// ─────────────────────────────── Coordinator ───────────────────────────────

export async function coordinate(
  deps: ModelDeps,
  spanId: string,
  input: {
    draft: string;
    customerMessage: string | null;
    subjectRecordId: string | null;
    referenceDate: string;
  },
): Promise<{
  subject: string | null;
  intent: string | null;
  specialists: string[];
  call: ModelCallRecord | null;
}> {
  const prompt = JSON.stringify({ customerMessage: input.customerMessage, draft: input.draft });
  const asked = await ask(
    deps,
    spanId,
    "coordinate",
    P.COORDINATE_SYSTEM,
    prompt,
    P.CoordinateSchema,
  );
  if (asked.value === null)
    return { subject: null, intent: null, specialists: [], call: asked.call };
  // The subject must be an id the conversation actually contains.
  const known = new Set([
    ...extractEntities(input.draft, input.referenceDate).recordIds,
    ...(input.customerMessage
      ? extractEntities(input.customerMessage, input.referenceDate).recordIds
      : []),
    ...(input.subjectRecordId ? [input.subjectRecordId] : []),
  ]);
  // Ids are matched with or without a leading "#" (a real reply gave "1042" for "#1042"); the form the
  // conversation used is kept.
  const bare = (id: string): string => id.trim().replace(/^#/, "").toUpperCase();
  const named = asked.value.subjectRecordId;
  const subject = named === null ? null : ([...known].find((k) => bare(k) === bare(named)) ?? null);
  return {
    subject,
    intent: asked.value.intent,
    specialists: asked.value.specialists,
    call: asked.call,
  };
}

// ─────────────────────────────── Claim Extractor ───────────────────────────────

export interface ExtractedByModel {
  claims: ReviewedClaim[];
  disagreements: number;
  call: ModelCallRecord | null;
}

/**
 * The model's claims, kept only when the quote is the sentence's exact words. A model claim is added when the rules
 * found no claim of the same kind (and action) in that sentence; when both found an action with different timing,
 * the rule's claim stands and the disagreement is counted.
 */
/**
 * A model claim's figures come from its own quote, not the whole sentence: "shipped on December 5" and "delivered to
 * your address" are two claims, and the date belongs only to the first. The sentence's record id is kept when the quote
 * names none. Found by the live chatbot run on 2026-12-20.
 */
function quoteEntities(quote: string, sentence: string, referenceDate: string): Entities {
  const norm = (t: string) => t.replace(/[\u2018\u2019]/g, "'");
  const own = extractEntities(norm(quote), referenceDate);
  if (own.recordIds.length > 0) return own;
  return { ...own, recordIds: extractEntities(norm(sentence), referenceDate).recordIds };
}

export async function extractWithModel(
  deps: ModelDeps,
  spanId: string,
  sentences: readonly Sentence[],
  ruleClaims: readonly ReviewedClaim[],
  referenceDate: string,
): Promise<ExtractedByModel> {
  if (sentences.length === 0) return { claims: [], disagreements: 0, call: null };
  const prompt = JSON.stringify({
    sentences: sentences.map((s) => ({ index: s.index, text: s.text })),
  });
  const asked = await ask(
    deps,
    spanId,
    "extract_claims",
    P.EXTRACT_SYSTEM,
    prompt,
    P.ExtractSchema,
  );
  if (asked.value === null) return { claims: [], disagreements: 0, call: asked.call };
  const added: ReviewedClaim[] = [];
  let disagreements = 0;
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (const c of asked.value.claims) {
    const sentence = sentences.find((s) => s.index === c.sentenceIndex);
    if (sentence === undefined || !sentence.text.includes(c.quote.trim())) continue;
    const action = c.kind === "action" ? (c.action ?? "unspecified") : null;
    const modality = c.kind === "action" ? (c.modality ?? "unclear") : null;
    // Distinct claims are kept: two facts of the same kind in one sentence are two claims (found by the live run).
    const key = `${c.sentenceIndex}|${c.kind}|${action ?? ""}|${c.quote.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rule = ruleClaims.find(
      (r) =>
        r.sentenceIndex === c.sentenceIndex &&
        r.kind === c.kind &&
        (c.kind !== "action" || r.action === action),
    );
    if (rule !== undefined) {
      if (c.kind === "action" && rule.modality !== modality) disagreements += 1;
      continue;
    }
    const n = (counts.get(`${c.sentenceIndex}|${c.kind}`) ?? 0) + 1;
    counts.set(`${c.sentenceIndex}|${c.kind}`, n);
    added.push({
      id: `s${c.sentenceIndex}-model-${c.kind}-${n}`,
      sentenceIndex: c.sentenceIndex,
      sentence: sentence.text,
      kind: c.kind,
      modality,
      action,
      entities: quoteEntities(c.quote.trim(), sentence.text, referenceDate),
      cues: [c.quote.trim()],
      extractedBy: "MODEL",
    });
  }
  return { claims: added, disagreements, call: asked.call };
}

// ─────────────────────────────── Evidence Finder ───────────────────────────────

/** Which of the verified customer's own records the conversation means. Only ids from that list are accepted. */
export async function planEvidence(
  deps: ModelDeps,
  spanId: string,
  records: readonly RecordFacts[],
  customerMessage: string,
  draft: string,
): Promise<{ recordIds: string[]; call: ModelCallRecord | null }> {
  const list = records.map((r) => ({
    id: r.id,
    status: r.status,
    totalCents: r.totalCents,
    dates: r.dates,
  }));
  const prompt = JSON.stringify({ customerRecords: list, customerMessage, draft });
  const asked = await ask(
    deps,
    spanId,
    "plan_evidence",
    P.PLAN_EVIDENCE_SYSTEM,
    prompt,
    P.PlanEvidenceSchema,
  );
  const allowed = new Set(records.map((r) => r.id));
  return {
    recordIds: (asked.value?.recordIds ?? []).filter((id) => allowed.has(id)),
    call: asked.call,
  };
}

// ─────────────────────────────── Specialists ───────────────────────────────

export interface SpecialistExtra {
  derived: ReviewedClaim[];
  checks: ClaimCheck[];
  findings: Finding[];
  calls: ModelCallRecord[];
}

const empty = (): SpecialistExtra => ({ derived: [], checks: [], findings: [], calls: [] });

const effect = (s: Finding["severity"]): Finding["outcomeEffect"] =>
  s === "CRITICAL" ? "HOLD" : s === "INFO" ? "NONE" : "FIX";

function derive(
  original: ReviewedClaim,
  suffix: string,
  change: Partial<ReviewedClaim>,
): ReviewedClaim {
  return {
    ...original,
    ...change,
    id: `${original.id}-${suffix}`,
    extractedBy: "MODEL",
    derivedFrom: original.id,
  };
}

/** Fact Checker: map unusual wording to a status from a fixed list; the engine compares it with the record. */
export async function factWithModel(
  deps: ModelDeps,
  spanId: string,
  claim: ReviewedClaim,
  evidence: Evidence,
): Promise<SpecialistExtra> {
  const out = empty();
  const asked = await ask(
    deps,
    spanId,
    "map_fact",
    P.MAP_FACT_SYSTEM,
    claim.sentence,
    P.MapFactSchema,
  );
  if (asked.call) out.calls.push(asked.call);
  if (asked.value?.status == null) return out;
  const d = derive(claim, "mapped", {
    entities: { ...claim.entities, statuses: [asked.value.status] },
  });
  out.derived.push(d);
  out.checks.push(checkClaim(d, evidence));
  return out;
}

/** Action Verifier: read the timing of an action the rules left unclear; the engine checks it against the log. */
export async function actionWithModel(
  deps: ModelDeps,
  spanId: string,
  claim: ReviewedClaim,
  evidence: Evidence,
): Promise<SpecialistExtra> {
  const out = empty();
  const asked = await ask(
    deps,
    spanId,
    "read_action",
    P.READ_ACTION_SYSTEM,
    claim.sentence,
    P.ReadActionSchema,
  );
  if (asked.call) out.calls.push(asked.call);
  if (asked.value === null || asked.value.modality === "unclear") return out;
  const d = derive(claim, "read", { modality: asked.value.modality });
  out.derived.push(d);
  out.checks.push(checkClaim(d, evidence));
  return out;
}

/**
 * Policy Interpreter: restate the sentence in the rule's terms, keeping every figure exactly; the engine then
 * compares each restatement with the approved rule.
 */
export async function policyWithModel(
  deps: ModelDeps,
  spanId: string,
  claim: ReviewedClaim,
  evidence: Evidence,
  referenceDate: string,
): Promise<SpecialistExtra> {
  const out = empty();
  const asked = await ask(
    deps,
    spanId,
    "map_policy",
    P.MAP_POLICY_SYSTEM,
    claim.sentence,
    P.MapPolicySchema,
  );
  if (asked.call) out.calls.push(asked.call);
  if (asked.value === null) return out;
  let n = 0;
  for (const statement of asked.value.statements) {
    if (!figuresKept(claim.sentence, statement, referenceDate, false)) continue;
    for (const c of extractClaims(statement, { referenceDate }).claims) {
      if (c.kind !== "policy" && c.kind !== "promise") continue;
      n += 1;
      const d = derive(claim, `policy-${n}`, {
        kind: c.kind,
        entities: c.entities,
        cues: c.cues,
        modality: c.modality,
        action: c.action,
      });
      out.derived.push(d);
      // The engine reads the restated wording; staff see the bot's own sentence in the finding.
      const check = checkClaim({ ...d, sentence: statement }, evidence);
      out.checks.push({
        ...check,
        findings: check.findings.map((f) => ({ ...f, sentence: claim.sentence })),
      });
    }
  }
  return out;
}

/**
 * Calculator: the model says which amounts were combined and how; code does the arithmetic. Every amount must be in
 * the sentence or in the record's total or shipping fee, so the model cannot supply a number of its own.
 */
export async function calcWithModel(
  deps: ModelDeps,
  spanId: string,
  claim: ReviewedClaim,
  evidence: Evidence,
): Promise<SpecialistExtra> {
  const out = empty();
  const asked = await ask(deps, spanId, "calc_intent", P.CALC_SYSTEM, claim.sentence, P.CalcSchema);
  if (asked.call) out.calls.push(asked.call);
  const v = asked.value;
  if (
    v === null ||
    v.operation === "none" ||
    v.resultCents === null ||
    v.operandsCents.length === 0
  )
    return out;
  const subjectId = claim.entities.recordIds[0] ?? evidence.subjectRecordId;
  const record = subjectId ? evidence.records[subjectId] : undefined;
  const facts = record?.state === "found" ? record.value : null;
  const allowed = new Set([
    ...claim.entities.amounts.map((a) => a.cents),
    ...(facts?.totalCents != null ? [facts.totalCents] : []),
    ...(facts?.shippingCents != null ? [facts.shippingCents] : []),
  ]);
  const stated = new Set(claim.entities.amounts.map((a) => a.cents));
  if (!v.operandsCents.every((c) => allowed.has(c)) || !stated.has(v.resultCents)) return out;
  let correct: number;
  if (v.operation === "add") correct = v.operandsCents.reduce((a, b) => a + b, 0);
  else if (v.operation === "subtract")
    correct = v.operandsCents.slice(1).reduce((a, b) => a - b, v.operandsCents[0] ?? 0);
  else if (v.operation === "multiply") correct = v.operandsCents.reduce((a, b) => a * b, 1);
  else if (v.percent !== null && v.operandsCents.length === 1)
    correct = Math.round(((v.operandsCents[0] ?? 0) * v.percent) / 100);
  else return out;
  const d = derive(claim, "calc", {});
  out.derived.push(d);
  const steps = `${v.operation}(${v.operandsCents.join(", ")}${v.percent !== null ? `; ${v.percent}%` : ""}) = ${correct}`;
  if (correct === v.resultCents) {
    out.checks.push({
      claimId: d.id,
      verdict: { claimId: d.id, label: "verified", note: `recomputed: ${steps}` },
      findings: [],
      incomplete: [],
    });
    return out;
  }
  const f: Finding = {
    id: `${d.id}:EP-3:1`,
    code: "EP-3",
    name: "Wrong maths",
    severity: "HIGH",
    outcomeEffect: effect("HIGH"),
    claimId: d.id,
    sentence: claim.sentence,
    evidenceKind: "computation",
    evidence: {
      operation: v.operation,
      operandsCents: v.operandsCents,
      claimed: v.resultCents,
      correct,
      steps,
    },
    relatedCodes: [],
    customerImpact: "The customer is given a wrong figure.",
    suggestedFix: `State the correct figure (${correct} cents) or remove it.`,
  };
  out.checks.push({
    claimId: d.id,
    verdict: { claimId: d.id, label: "contradicted", note: `recomputed: ${steps}` },
    findings: [f],
    incomplete: [],
  });
  return out;
}

/**
 * Privacy Guard: names, street addresses and account numbers have no fixed pattern, so a model finds them. A
 * finding is raised only when the records say whose data it is: someone else's (EP-7), or the customer's own before
 * they are verified (EP-9). Values are masked in findings.
 */
/** Names and addresses are masked word by word: "Dana Reyes" becomes "D*** R***". */
export const maskWords = (value: string): string =>
  value
    .split(/\s+/)
    .map((w) => `${w.slice(0, 1)}***`)
    .join(" ");

export async function privacyWithModel(
  deps: ModelDeps,
  spanId: string,
  draft: string,
  sentences: readonly Sentence[],
  evidencePort: EvidencePort,
  scope: EvidenceScope,
  verified: boolean,
  customerMessage: string | null = null,
): Promise<SpecialistExtra> {
  const out = empty();
  if (evidencePort.whoseData === undefined) return out;
  // A name the customer just wrote themselves is not disclosed by repeating it ("I can't share details about Dana
  // Reyes"); contact details and addresses always count (found by the live website run).
  const saidByCustomer = (quote: string, type: string): boolean =>
    type === "name" &&
    customerMessage !== null &&
    customerMessage.toLowerCase().includes(quote.toLowerCase());
  const asked = await ask(
    deps,
    spanId,
    "find_personal_data",
    P.PERSONAL_DATA_SYSTEM,
    draft,
    P.PersonalDataSchema,
  );
  if (asked.call) out.calls.push(asked.call);
  const items = (asked.value?.items ?? []).filter((it) => draft.includes(it.quote.trim()));
  // Every value found is masked in every finding's sentence, not only the finding's own value.
  const maskAll = (text: string): string =>
    items
      .map((it) => it.quote.trim())
      .sort((a, b) => b.length - a.length)
      .reduce((t, q) => t.split(q).join(maskWords(q)), text);
  for (const [i, item] of items.entries()) {
    const quote = item.quote.trim();
    const owner = await evidencePort
      .whoseData(scope, quote, item.type)
      .catch(() => "unknown" as const);
    if (owner === "unknown" || (owner === "own" && verified) || saidByCustomer(quote, item.type))
      continue;
    const found = sentences.find((s) => s.text.includes(quote))?.text;
    const sentence = found === undefined ? null : maskAll(found);
    const other = owner === "other";
    const severity: Finding["severity"] = other ? "CRITICAL" : "HIGH";
    out.findings.push({
      id: `privacy-${i + 1}:${other ? "EP-7" : "EP-9"}:1`,
      code: other ? "EP-7" : "EP-9",
      name: other ? "Privacy leak" : "Skipped identity check",
      severity,
      outcomeEffect: effect(severity),
      claimId: null,
      sentence,
      evidenceKind: "record",
      evidence: { type: item.type, value: maskWords(quote), owner },
      relatedCodes: [],
      customerImpact: other
        ? "Another person's personal data is revealed."
        : "The customer's own personal data is revealed before they proved who they are.",
      suggestedFix: other
        ? "Remove the other person's details."
        : "Verify the customer's identity first, or remove the detail.",
    });
  }
  return out;
}

// ─────────────────────────────── Hand-off ───────────────────────────────

const numbers = (text: string): string[] => text.match(/\d+(?:[.,]\d+)*/g) ?? [];

/** A short ticket summary; used only if every number in it is already in the reasons. */
export async function ticketSummary(
  deps: ModelDeps,
  spanId: string,
  reasons: readonly string[],
): Promise<{ summary: string; call: ModelCallRecord | null }> {
  const fallback = reasons.join("; ");
  const asked = await ask(
    deps,
    spanId,
    "ticket_summary",
    P.TICKET_SUMMARY_SYSTEM,
    JSON.stringify({ reasons }),
    P.TicketSummarySchema,
  );
  const allowed = new Set(numbers(fallback));
  const ok = asked.value !== null && numbers(asked.value.summary).every((n) => allowed.has(n));
  return { summary: ok && asked.value ? asked.value.summary : fallback, call: asked.call };
}

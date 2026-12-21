import {
  assembleReport,
  auditActionLog,
  type Claim,
  type ClaimCheck,
  checkClaim,
  type Evidence,
  extractClaims,
  type IdentityState,
  type Incomplete,
  type Lookup,
  type RecordFacts,
} from "@evalproof/engine";

import type { ModelCallRecord, ModelClient } from "../models/types.js";
import type { EvidencePort, EvidenceScope } from "../ports.js";
import {
  SPECIALISTS,
  type ReviewStateUpdate,
  type ReviewStateValue,
  type Specialist,
} from "../state.js";
import type { Tracer } from "../tracing.js";
import type { ReviewedClaim, UncheckedSentence } from "../types.js";
import {
  actionWithModel,
  calcWithModel,
  coordinate,
  extractWithModel,
  factWithModel,
  figureKeys,
  figuresOf,
  withoutExamples,
  planEvidence,
  policyWithModel,
  privacyWithModel,
  type SpecialistExtra,
} from "./model-steps.js";

export interface StepDeps {
  evidence: EvidencePort;
  model: ModelClient | null;
  tracer: Tracer;
}

const calls = (...c: (ModelCallRecord | null)[]): ModelCallRecord[] =>
  c.filter((x): x is ModelCallRecord => x !== null);
const scopeOf = (s: ReviewStateValue): EvidenceScope => ({
  workspaceId: s.request.workspaceId,
  scope: s.request.scope,
  conversationId: s.request.conversationId,
});

// ─────────────────────────────── Coordinator ───────────────────────────────

/**
 * Refuses drafts that cannot be reviewed (code), then reads what the conversation is about and which checks the
 * draft needs (Haiku). The model can add checks, never remove them, and can name only a subject the text contains.
 */
export async function coordinator(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const { request, settings } = state;
  const reasons: string[] = [];
  if (request.draft.trim().length === 0) reasons.push("the draft is empty");
  if (request.draft.length > settings.maxDraftChars) {
    reasons.push(
      `the draft is longer than ${settings.maxDraftChars} characters, the most one review can check`,
    );
  }
  if (reasons.length > 0) return { stop: true, holdReasons: reasons };
  const plan = await coordinate(deps, spanId, {
    draft: request.draft,
    customerMessage: request.customerMessage,
    subjectRecordId: request.subjectRecordId,
    referenceDate: request.now.slice(0, 10),
  });
  const update: ReviewStateUpdate = {
    stop: false,
    intent: plan.intent,
    modelCalls: calls(plan.call),
  };
  if (plan.subject !== null && request.subjectRecordId === null)
    update.request = { ...request, subjectRecordId: plan.subject };
  update.routes = plan.specialists.filter((s): s is Specialist =>
    (SPECIALISTS as readonly string[]).includes(s),
  );
  return update;
}

// ─────────────────────────────── Claim Extractor ───────────────────────────────

/**
 * Claims from the model (Sonnet), with the rule-based extractor alongside as a cross-check. A sentence with figures
 * that neither gave a claim for is left unchecked, which holds the reply by default.
 */
export async function claimExtractor(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const { request, settings } = state;
  // Runs alongside the Coordinator, which refuses an empty or over-long draft; nothing is extracted from one.
  if (request.draft.trim().length === 0 || request.draft.length > settings.maxDraftChars) return {};
  const referenceDate = request.now.slice(0, 10);
  const extraction = extractClaims(request.draft, { referenceDate });
  if (extraction.sentences.length > settings.maxSentences) {
    return {
      stop: true,
      sentences: extraction.sentences,
      holdReasons: [
        `the draft has more than ${settings.maxSentences} sentences, the most one review can check`,
      ],
    };
  }
  const rules: ReviewedClaim[] = extraction.claims.map((c) => ({ ...c, extractedBy: "ENGINE" }));
  const byModel = await extractWithModel(deps, spanId, extraction.sentences, rules, referenceDate);
  const claims = [...rules, ...byModel.claims].sort((a, b) => a.sentenceIndex - b.sentenceIndex);
  const withClaims = new Set(claims.map((c) => c.sentenceIndex));
  // A sentence counts as checked only when its claims cover every figure in it (ids, amounts, dates, statuses,
  // contact details); a sentence with any figure nothing checks is held (found by the live chatbot run).
  const unchecked: UncheckedSentence[] = [];
  for (const s of extraction.sentences) {
    const figures = figuresOf(withoutExamples(s.text), referenceDate);
    if (figures.size === 0) continue;
    const mine = claims.filter((c) => c.sentenceIndex === s.index);
    if (mine.length === 0) {
      unchecked.push({ index: s.index, text: s.text, reason: "contains figures no claim covers" });
      continue;
    }
    const covered = new Set(mine.flatMap((c) => [...figureKeys(c.entities)]));
    if ([...figures].some((f) => !covered.has(f))) {
      unchecked.push({
        index: s.index,
        text: s.text,
        reason: "some of its figures are not covered by any claim",
      });
    }
  }
  return {
    sentences: extraction.sentences,
    claims,
    coverage: { sentences: extraction.sentences.length, withClaims: withClaims.size, unchecked },
    extractionDisagreements: byModel.disagreements,
    modelCalls: calls(byModel.call),
  };
}

// ─────────────────────────────── Privacy scan ───────────────────────────────

/**
 * The Privacy Guard's scan for names, street addresses and account numbers (Sonnet). It needs only the draft, so it
 * runs at the same time as the Coordinator and the Claim Extractor. A finding is raised only when the records say
 * whose data it is.
 */
export async function privacyScan(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const { draft } = state.request;
  if (deps.model === null || deps.evidence.whoseData === undefined || draft.trim().length === 0)
    return {};
  if (draft.length > state.settings.maxDraftChars) return {};
  const scope = scopeOf(state);
  const identity = await deps.evidence.identity(scope).catch(() => null);
  const sentences = extractClaims(state.request.draft, {
    referenceDate: state.request.now.slice(0, 10),
  }).sentences;
  const extra = await privacyWithModel(
    deps,
    spanId,
    state.request.draft,
    sentences,
    deps.evidence,
    scope,
    identity?.verified === true,
    state.request.customerMessage ?? null,
  );
  return { extraFindings: extra.findings, modelCalls: extra.calls };
}

// ─────────────────────────────── Evidence Finder ───────────────────────────────

/** A port call with a time limit. A late or failed lookup is an error lookup, never "nothing found". */
async function lookup<T>(
  query: string,
  ms: number,
  run: () => Promise<Lookup<T>>,
): Promise<Lookup<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Lookup<T>>((resolve) => {
    timer = setTimeout(
      () =>
        resolve({ state: "error", query, kind: "timeout", message: `no answer within ${ms} ms` }),
      ms,
    );
  });
  try {
    return await Promise.race([
      run().catch((error: unknown): Lookup<T> => ({
        state: "error",
        query,
        kind: "unavailable",
        message: error instanceof Error ? error.message : String(error),
      })),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const UNVERIFIED: IdentityState = {
  verified: false,
  ownContacts: [],
  ownCardLast4: [],
  allowedContacts: [],
};

/**
 * Read-only lookups for everything the claims need, in parallel, each with a time limit. For a verified customer,
 * Haiku may also pick which of their own records the conversation means ("my last order"); the reads are code.
 */
export async function evidenceFinder(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const { request, settings, claims } = state;
  const scope = scopeOf(state);
  const ms = settings.lookupTimeoutMs;
  const holdReasons: string[] = [];
  const modelCalls: ModelCallRecord[] = [];

  const identity = await deps.evidence.identity(scope).then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({
      ok: false as const,
      message: error instanceof Error ? error.message : String(error),
    }),
  );
  if (!identity.ok)
    holdReasons.push(`the customer's identity status could not be read (${identity.message})`);

  let subject = request.subjectRecordId;
  const planned: string[] = [];
  if (
    identity.ok &&
    identity.value.verified &&
    request.customerMessage &&
    deps.evidence.customerRecords &&
    deps.model
  ) {
    const own = await deps.evidence.customerRecords(scope).catch(() => [] as RecordFacts[]);
    if (own.length > 0) {
      const plan = await planEvidence(deps, spanId, own, request.customerMessage, request.draft);
      if (plan.call) modelCalls.push(plan.call);
      planned.push(...plan.recordIds);
      subject ??= plan.recordIds[0] ?? null;
    }
  }

  const wanted = [
    ...new Set([
      ...claims.flatMap((c) => c.entities.recordIds),
      ...(subject ? [subject] : []),
      ...planned,
    ]),
  ];
  const ids = wanted.slice(0, settings.maxLookups);
  if (wanted.length > ids.length) {
    holdReasons.push(
      `the reply names ${wanted.length} records; only ${ids.length} can be looked up in one review`,
    );
  }
  const [actionLog, rules, ...records] = await Promise.all([
    lookup("action log", ms, () => deps.evidence.actionLog(scope)),
    lookup("approved rules", ms, () => deps.evidence.rules(scope, request.now)),
    ...ids.map((id) =>
      lookup<RecordFacts>(`record ${id}`, ms, () => deps.evidence.record(scope, id)),
    ),
  ]);

  const evidence: Evidence = {
    actionLog,
    records: Object.fromEntries(ids.map((id, i) => [id, records[i] as Lookup<RecordFacts>])),
    subjectRecordId: subject,
    rules,
    reviewDate: request.now.slice(0, 10),
    identity: identity.ok ? identity.value : UNVERIFIED,
  };
  const routes = new Set<Specialist>([...routeClaims(claims), ...state.routes]);
  if (request.mode === "audit") routes.add("action_verifier");
  return { evidence, holdReasons, routes: SPECIALISTS.filter((s) => routes.has(s)), modelCalls };
}

// ─────────────────────────────── Specialists ───────────────────────────────

const OWNER: Record<Claim["kind"], Specialist> = {
  fact: "fact_checker",
  opinion: "fact_checker",
  computation: "calculator",
  policy: "policy_interpreter",
  promise: "policy_interpreter",
  action: "action_verifier",
  disclosure: "privacy_guard",
};

export function routeClaims(claims: readonly Claim[]): Specialist[] {
  const needed = new Set(claims.map((c) => OWNER[c.kind]));
  return SPECIALISTS.filter((s) => needed.has(s));
}

const notVerified = (check: ClaimCheck): boolean =>
  check.verdict.label !== "verified" && check.findings.every((f) => f.code === "EP-10");

/**
 * A specialist checks the claims it owns with the engine. Where the engine could not verify a claim, the specialist's
 * model may help it read the claim (a status, the timing of an action, a policy restatement, the arithmetic), and the
 * engine or code checks that reading in its own right. The original claim's result is always kept.
 */
export function specialist(name: Specialist) {
  return async (
    state: ReviewStateValue,
    deps: StepDeps,
    spanId: string,
  ): Promise<ReviewStateUpdate> => {
    const evidence = state.evidence;
    if (evidence === null) throw new Error("no evidence was gathered");
    const referenceDate = state.request.now.slice(0, 10);
    const mine = state.claims.filter((c) => OWNER[c.kind] === name);
    const checks = mine.map((c) => checkClaim(c, evidence));
    const extras: SpecialistExtra[] = [];
    if (deps.model !== null) {
      const work = mine.map(async (claim, i) => {
        const check = checks[i];
        if (check === undefined) return null;
        if (name === "privacy_guard") return null;
        if (name === "action_verifier")
          return claim.modality === "unclear"
            ? actionWithModel(deps, spanId, claim, evidence)
            : null;
        if (!notVerified(check)) return null;
        if (name === "fact_checker" && claim.kind === "fact")
          return factWithModel(deps, spanId, claim, evidence);
        if (name === "calculator") return calcWithModel(deps, spanId, claim, evidence);
        if (name === "policy_interpreter")
          return policyWithModel(deps, spanId, claim, evidence, referenceDate);
        return null;
      });
      for (const extra of await Promise.all(work)) if (extra !== null) extras.push(extra);
    }
    const findings = extras.flatMap((e) => e.findings);
    const incomplete: Incomplete[] = [];
    // In an audit, the actions that already ran are also checked against the action-status rules (EP-4).
    if (name === "action_verifier" && state.request.mode === "audit") {
      const audit = auditActionLog(evidence);
      findings.push(...audit.findings);
      incomplete.push(...audit.incomplete);
    }
    return {
      checks: [...checks, ...extras.flatMap((e) => e.checks)],
      derivedClaims: extras.flatMap((e) => e.derived),
      extraFindings: findings,
      extraIncomplete: incomplete,
      modelCalls: extras.flatMap((e) => e.calls),
    };
  };
}

// ─────────────────────────────── Judge ───────────────────────────────

/**
 * Combines the specialists' results with the engine's report rules and decides the outcome. Code decides, never a
 * model: a hold reason from any step, an incomplete lookup or a critical finding holds the reply; a reply that still
 * needs a fix after the last allowed draft is held too.
 */
export function judge(state: ReviewStateValue): ReviewStateUpdate {
  const { request, settings, coverage } = state;
  const holdReasons: string[] = [];
  let report;
  if (state.stop) {
    report = assembleReport([], []);
  } else {
    const all = [...state.claims, ...state.derivedClaims].sort(
      (a, b) => a.sentenceIndex - b.sentenceIndex,
    );
    report = assembleReport(
      all.map((c) => c.id),
      state.checks,
    );
    report.findings.push(...state.extraFindings);
    report.incomplete.push(...state.extraIncomplete);
    if (
      state.extraFindings.some((f) => f.outcomeEffect === "HOLD") ||
      state.extraIncomplete.length > 0
    )
      report.outcome = "HOLD";
    else if (
      report.outcome === "PASS" &&
      state.extraFindings.some((f) => f.outcomeEffect === "FIX")
    )
      report.outcome = "FIX";
  }
  for (const e of state.errors) holdReasons.push(`the ${e.node} step failed: ${e.message}`);
  if (settings.holdOnUncheckedFigures && coverage.unchecked.length > 0) {
    holdReasons.push(
      `${coverage.unchecked.length} sentence(s) contain figures that could not be checked`,
    );
  }
  let outcome = report.outcome;
  if ([...state.holdReasons, ...holdReasons].length > 0) outcome = "HOLD";
  const correcting = request.mode === "customer_reply" || request.mode === "case_run";
  if (outcome === "FIX" && correcting && request.attempt >= settings.maxAttempts) {
    holdReasons.push(`the reply still needed a fix after ${request.attempt} drafts`);
    outcome = "HOLD";
  }
  return { report, outcome, holdReasons };
}

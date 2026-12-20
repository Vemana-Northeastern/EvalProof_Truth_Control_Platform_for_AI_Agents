import { createHash } from "node:crypto";

import type { Finding } from "@evalproof/engine";
import type { JsonValue } from "@evalproof/ledger";

import type { LedgerPort } from "../ports.js";
import { CORRECTION_SYSTEM, CorrectionSchema } from "../prompts.js";
import type { ModelCallRecord } from "../models/types.js";
import type { ReviewStateUpdate, ReviewStateValue } from "../state.js";
import { HOLD_MESSAGE, type CorrectionItem, type Priority, type TicketProposal } from "../types.js";
import { ticketSummary } from "./model-steps.js";
import type { StepDeps } from "./review.js";

// ─────────────────────────────── Corrector ───────────────────────────────

function describe(f: Finding): string {
  const e = f.evidence;
  const parts = [
    "reason",
    "note",
    "expected",
    "found",
    "claimed",
    "recorded",
    "correct",
    "rule",
    "clause",
  ]
    .filter((k) => e[k] !== undefined && e[k] !== null)
    .map((k) => `${k}: ${typeof e[k] === "string" ? e[k] : JSON.stringify(e[k])}`);
  return parts.length > 0 ? `${f.name} (${parts.join("; ")})` : f.name;
}

export function correctionItems(findings: readonly Finding[]): CorrectionItem[] {
  return findings
    .filter((f) => f.outcomeEffect !== "NONE")
    .map((f) => ({
      sentence: f.sentence,
      code: f.code,
      problem: describe(f),
      fix: f.suggestedFix,
    }));
}

export function templateMessage(items: readonly CorrectionItem[]): string {
  const lines = items.map(
    (it, i) =>
      `${i + 1}. ${it.sentence ? `"${it.sentence}"` : "The action"}: ${it.problem}. Fix: ${it.fix}`,
  );
  return [
    "Your draft was not sent to the customer. Rewrite it so that every statement matches the records.",
    ...lines,
    "Keep the other sentences as they are. Do not add new facts, amounts, dates or promises.",
  ].join("\n");
}

const numbers = (text: string): string[] => text.match(/\d+(?:[.,]\d+)*/g) ?? [];

/**
 * Builds the correction note from the findings. A model may rephrase it, but every number in the rephrased note must
 * already be in the template, or the template is used: the facts come from the findings, not from the model.
 */
export async function corrector(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const items = correctionItems(state.report?.findings ?? []);
  const template = templateMessage(items);
  if (!state.settings.modelAssist.correction || deps.model === null) {
    return { correction: { message: template, items, phrasedBy: "template" } };
  }
  const model = deps.model;
  const prompt = JSON.stringify({ problems: items });
  const result = await deps.tracer.span(
    "model:correction",
    spanId,
    { system: CORRECTION_SYSTEM, prompt },
    async () => {
      const r = await model.complete({
        task: "correction",
        system: CORRECTION_SYSTEM,
        prompt,
        schema: CorrectionSchema,
      });
      return { output: r, attributes: { model: r.model, ok: r.ok } };
    },
  );
  const call = {
    task: "correction" as const,
    model: result.model,
    ok: result.ok,
    reason: result.ok ? null : result.reason,
    latencyMs: result.latencyMs,
  };
  const allowed = new Set(numbers(template));
  if (result.ok && numbers(result.value.message).every((n) => allowed.has(n))) {
    return {
      correction: { message: result.value.message, items, phrasedBy: "model" },
      modelCalls: [call],
    };
  }
  return { correction: { message: template, items, phrasedBy: "template" }, modelCalls: [call] };
}

// ─────────────────────────────── Receipt Writer ───────────────────────────────

export const sha256 = (text: string): string => createHash("sha256").update(text).digest("hex");

/**
 * Writes the decision to the ledger. The receipt holds the outcome, the findings' codes and ids, the rule versions
 * and record ids read, and a hash of the draft (not its text). If it cannot be written, the reply is held: a
 * decision that cannot be proved is not released.
 */
export async function receiptWriter(
  state: ReviewStateValue,
  ledger: LedgerPort,
): Promise<ReviewStateUpdate> {
  const { request, report, outcome, coverage, claims, evidence } = state;
  const holdReasons = [...state.holdReasons];
  const rules =
    evidence?.rules.state === "found"
      ? evidence.rules.value.filter((r) => r.status === "approved")
      : [];
  const payload = {
    reviewId: request.reviewId,
    mode: request.mode,
    attempt: request.attempt,
    simulated: request.simulated,
    outcome,
    draftSha256: sha256(request.draft),
    claims: claims.length,
    claimsFromModel: claims.filter((c) => c.extractedBy === "MODEL").length,
    derivedClaims: state.derivedClaims.length,
    extractionDisagreements: state.extractionDisagreements,
    findings: (report?.findings ?? []).map((f) => ({
      id: f.id,
      code: f.code,
      severity: f.severity,
    })),
    incomplete: (report?.incomplete ?? []).length,
    holdReasons,
    uncheckedSentences: coverage.unchecked.map((u) => u.index),
    rules: rules.map((r) => ({ id: r.id, version: r.version })),
    records: Object.keys(evidence?.records ?? {}).sort(),
    modelCalls: state.modelCalls.length,
    staffOverride: request.staffOverride ?? null,
  };
  try {
    const receipt = await ledger.append(`review:${request.reviewId}:${request.attempt}`, {
      workspaceId: request.workspaceId,
      kind: "review",
      subjectId: `${request.reviewId}#${request.attempt}`,
      payload: JSON.parse(JSON.stringify(payload)) as JsonValue,
      createdAt: request.now,
    });
    return { receipt };
  } catch (error) {
    return {
      outcome: "HOLD",
      holdReasons: [
        `the receipt could not be written (${error instanceof Error ? error.message : String(error)})`,
      ],
    };
  }
}

// ─────────────────────────────── Hand-off ───────────────────────────────

/** Ticket priority from the most serious problem: privacy and permission first, then critical, then the rest. */
export function priorityOf(findings: readonly Finding[]): Priority {
  if (findings.some((f) => (f.code === "EP-7" || f.code === "EP-5") && f.severity === "CRITICAL"))
    return "URGENT";
  if (findings.some((f) => f.severity === "CRITICAL")) return "HIGH";
  if (findings.some((f) => f.severity === "HIGH")) return "NORMAL";
  return "NORMAL";
}

async function ticket(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<{ ticket: TicketProposal; call: ModelCallRecord | null }> {
  const findings = state.report?.findings ?? [];
  const priority = priorityOf(findings);
  const due = new Date(
    Date.parse(state.request.now) + state.settings.ticketDueMinutes[priority] * 60_000,
  );
  const reasons = [
    ...new Set([
      ...findings.filter((f) => f.outcomeEffect === "HOLD").map((f) => `${f.code} ${f.name}`),
      ...(state.report?.incomplete ?? []).map((i) => `could not check: ${i.reason}`),
      ...state.holdReasons,
    ]),
  ];
  const { summary, call } = await ticketSummary(deps, spanId, reasons);
  return {
    ticket: {
      priority,
      summary,
      dueAt: due.toISOString(),
      reasons,
      simulated: state.request.simulated,
    },
    call,
  };
}

/** What each person sees, by mode and outcome. Nothing reaches a customer that was not reviewed. */
export async function handoff(
  state: ReviewStateValue,
  deps: StepDeps,
  spanId: string,
): Promise<ReviewStateUpdate> {
  const { request, outcome } = state;
  const report = state.report;
  const verdict = (id: string) => report?.verdicts.find((x) => x.claimId === id);
  if (request.mode === "audit") return { delivery: { kind: "report" } };
  if (request.mode === "staff_reply") {
    const requiresOverride = outcome !== "PASS";
    const overrideRecorded =
      requiresOverride && request.staffOverride !== undefined && state.receipt !== null;
    return {
      delivery: {
        kind: "advisory",
        canSend: !requiresOverride || overrideRecorded,
        requiresOverride,
        overrideRecorded,
      },
    };
  }
  if (outcome === "PASS") {
    // A claim counts as checked when it, or a specialist's model-assisted reading of it, was verified.
    const verifiedById = new Set(
      [...state.claims, ...state.derivedClaims]
        .filter((c) => verdict(c.id)?.label === "verified")
        .map((c) => c.derivedFrom ?? c.id),
    );
    const notChecked = [
      ...new Set([
        ...state.claims
          .filter((c) => verdict(c.id) !== undefined && !verifiedById.has(c.id))
          .map((c) => c.sentence),
        ...state.coverage.unchecked.map((u) => u.text),
      ]),
    ];
    return {
      delivery: {
        kind: "send",
        text: request.draft,
        badge: notChecked.length === 0 ? "checked" : "partly_checked",
        notChecked,
      },
    };
  }
  if (outcome === "FIX" && state.correction !== null)
    return { delivery: { kind: "correct", note: state.correction } };
  if (request.mode !== "customer_reply")
    return { delivery: { kind: "hold", customerMessage: HOLD_MESSAGE, ticket: null } };
  const made = await ticket(state, deps, spanId);
  return {
    delivery: { kind: "hold", customerMessage: HOLD_MESSAGE, ticket: made.ticket },
    modelCalls: made.call ? [made.call] : [],
  };
}

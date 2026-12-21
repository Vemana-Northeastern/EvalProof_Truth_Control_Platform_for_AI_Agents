import { END, START, StateGraph } from "@langchain/langgraph";

import type { ModelClient } from "./models/types.js";
import { corrector, handoff, receiptWriter } from "./nodes/finish.js";
import {
  claimExtractor,
  coordinator,
  evidenceFinder,
  judge,
  privacyScan,
  specialist,
  type StepDeps,
} from "./nodes/review.js";
import type { Ports } from "./ports.js";
import {
  ReviewState,
  type ReviewStateUpdate,
  type ReviewStateValue,
  SPECIALISTS,
} from "./state.js";
import { Tracer } from "./tracing.js";
import {
  DEFAULT_SETTINGS,
  type ReviewRequest,
  ReviewRequestSchema,
  type ReviewResult,
  type ReviewSettings,
  ReviewSettingsSchema,
} from "./types.js";

export interface ReviewOptions {
  ports: Ports;
  /** Null runs with no model at all: every model-assisted step takes its deterministic fallback. */
  model: ModelClient | null;
  settings?: Partial<ReviewSettings>;
  /** For span timestamps only; verdicts never read the clock. */
  clock?: () => Date;
}

type Step = (
  state: ReviewStateValue,
  spanId: string,
) => Promise<ReviewStateUpdate> | ReviewStateUpdate;

/**
 * Wraps a step in a trace span. A step that throws does not crash the review: the error is recorded, and the judge
 * holds the reply because a step failed.
 */
function traced(name: string, tracer: Tracer, root: () => string, step: Step) {
  return async (state: ReviewStateValue): Promise<ReviewStateUpdate> => {
    try {
      return await tracer.span(
        name,
        root(),
        { reviewId: state.request.reviewId, attempt: state.request.attempt },
        async (spanId) => ({
          output: await step(state, spanId),
        }),
      );
    } catch (error) {
      return {
        errors: [{ node: name, message: error instanceof Error ? error.message : String(error) }],
      };
    }
  };
}

function buildGraph(deps: StepDeps, ports: Ports, root: () => string) {
  const t = (name: string, step: Step) => traced(name, deps.tracer, root, step);
  const graph = new StateGraph(ReviewState)
    .addNode(
      "coordinator",
      t("coordinator", (s, id) => coordinator(s, deps, id)),
    )
    .addNode(
      "claim_extractor",
      t("claim_extractor", (s, id) => claimExtractor(s, deps, id)),
    )
    .addNode(
      "evidence_finder",
      t("evidence_finder", (s, id) => evidenceFinder(s, deps, id)),
    )
    .addNode(
      "fact_checker",
      t("fact_checker", (s, id) => specialist("fact_checker")(s, deps, id)),
    )
    .addNode(
      "calculator",
      t("calculator", (s, id) => specialist("calculator")(s, deps, id)),
    )
    .addNode(
      "policy_interpreter",
      t("policy_interpreter", (s, id) => specialist("policy_interpreter")(s, deps, id)),
    )
    .addNode(
      "action_verifier",
      t("action_verifier", (s, id) => specialist("action_verifier")(s, deps, id)),
    )
    .addNode(
      "privacy_guard",
      t("privacy_guard", (s, id) => specialist("privacy_guard")(s, deps, id)),
    )
    .addNode(
      "judge",
      t("judge", (s) => judge(s)),
    )
    .addNode(
      "corrector",
      t("corrector", (s, id) => corrector(s, deps, id)),
    )
    .addNode(
      "receipt_writer",
      t("receipt_writer", (s) => receiptWriter(s, ports.ledger)),
    )
    .addNode(
      "handoff",
      t("handoff", (s, id) => handoff(s, deps, id)),
    )
    .addNode(
      "privacy_scan",
      t("privacy_scan", (s, id) => privacyScan(s, deps, id)),
    )
    // The first three steps need only the draft, so they run at the same time, then join at the gate.
    .addNode("gate", () => ({}))
    .addEdge(START, "coordinator")
    .addEdge(START, "claim_extractor")
    .addEdge(START, "privacy_scan")
    .addEdge("coordinator", "gate")
    .addEdge("claim_extractor", "gate")
    .addEdge("privacy_scan", "gate")
    .addConditionalEdges(
      "gate",
      (s) => (s.stop || s.errors.length > 0 ? "judge" : "evidence_finder"),
      ["judge", "evidence_finder"],
    )
    .addConditionalEdges(
      "evidence_finder",
      (s) => (s.evidence === null || s.routes.length === 0 ? ["judge"] : [...s.routes]),
      [...SPECIALISTS, "judge"],
    );
  for (const s of SPECIALISTS) graph.addEdge(s, "judge");
  graph
    .addConditionalEdges(
      "judge",
      (s) =>
        s.outcome === "FIX" &&
        (s.request.mode === "customer_reply" || s.request.mode === "case_run")
          ? "corrector"
          : "receipt_writer",
      ["corrector", "receipt_writer"],
    )
    .addEdge("corrector", "receipt_writer")
    .addEdge("receipt_writer", "handoff")
    .addEdge("handoff", END);
  return graph.compile();
}

/**
 * Review one draft. The graph never sends anything itself: it returns what should happen (send, correct, hold,
 * advise, report) and the caller does it. The chatbot is never part of the graph (ADR 0001).
 */
export async function reviewDraft(
  input: ReviewRequest,
  options: ReviewOptions,
): Promise<ReviewResult> {
  const request = ReviewRequestSchema.parse(input);
  const settings = ReviewSettingsSchema.parse({ ...DEFAULT_SETTINGS, ...options.settings });
  const traceId = `review-${request.reviewId}-${request.attempt}`;
  const tracer = new Tracer(traceId, options.ports.trace, options.clock);
  const deps: StepDeps = { evidence: options.ports.evidence, model: options.model, tracer };
  let rootId = "";
  const final = await tracer.span("review", null, { request, settings }, async (spanId) => {
    rootId = spanId;
    const state = (await buildGraph(deps, options.ports, () => rootId).invoke({
      request,
      settings,
    })) as ReviewStateValue;
    return {
      output: state,
      attributes: {
        mode: request.mode,
        attempt: request.attempt,
        outcome: state.outcome,
        model_calls: state.modelCalls.length,
      },
    };
  });
  return {
    reviewId: request.reviewId,
    attempt: request.attempt,
    mode: request.mode,
    outcome: final.outcome,
    report: final.report ?? {
      verdicts: [],
      findings: [],
      incomplete: [],
      pending: [],
      outcome: "HOLD",
    },
    // The claims extracted from the draft, then the specialists' model-assisted readings (each with derivedFrom).
    claims: [...final.claims, ...final.derivedClaims],
    coverage: final.coverage,
    holdReasons: [...new Set(final.holdReasons)],
    delivery: final.delivery ?? {
      kind: "hold",
      customerMessage: "A team member is checking this for you.",
      ticket: null,
    },
    receipt: final.receipt,
    traceId,
    modelCalls: final.modelCalls,
  };
}

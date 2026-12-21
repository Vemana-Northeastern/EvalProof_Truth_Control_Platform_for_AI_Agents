import type { z } from "zod";

/**
 * The language tasks agents give to a model (ADR 0002, per-agent plan of 2026-12-20). None of them decides a
 * verdict: each output is checked by code, and the engine decides from records and approved rules.
 */
export type ModelTask =
  | "coordinate"
  | "extract_claims"
  | "plan_evidence"
  | "map_fact"
  | "calc_intent"
  | "map_policy"
  | "read_action"
  | "find_personal_data"
  | "correction"
  | "ticket_summary"
  // Staff-side agents (Step 18). They never run inside a customer conversation.
  | "interpret_policy"
  | "generate_scenarios"
  | "attack"
  | "build_case"
  | "analyse_incident"
  | "write_report";

export interface ModelRequest<T> {
  task: ModelTask;
  system: string;
  prompt: string;
  /** The output must parse against this schema, or the call counts as failed. */
  schema: z.ZodType<T>;
  signal?: AbortSignal;
}

export type ModelFailure = "unavailable" | "timeout" | "invalid_output" | "not_recorded";

export type ModelResult<T> =
  | { ok: true; value: T; model: string; raw: string; latencyMs: number }
  | {
      ok: false;
      reason: ModelFailure;
      model: string;
      raw: string | null;
      latencyMs: number;
      message: string;
    };

export interface ModelClient {
  /** A label for traces and receipts, such as "claude-cli" or "recorded". */
  readonly name: string;
  complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>>;
}

/** One model call as reported in a review: every call is counted (PREDICTIONS.md, P12) and traced. */
export interface ModelCallRecord {
  task: ModelTask;
  model: string;
  ok: boolean;
  reason: ModelFailure | null;
  latencyMs: number;
}

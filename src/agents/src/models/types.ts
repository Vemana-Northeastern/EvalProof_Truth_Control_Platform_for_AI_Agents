import type { z } from "zod";

/**
 * The language tasks a model may help with in the review graph (ADR 0002). None of them decides a verdict:
 * - `claim_rewrite`: restate a sentence the rule-based extractor could not read, so the rules can extract claims
 *   from it; the rewrite may not add any id, amount, date or contact detail the sentence did not contain;
 * - `correction`: phrase the correction note sent back to the chatbot; the facts in the note come from findings.
 */
export type ModelTask = "claim_rewrite" | "correction";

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
  /** A label for traces and receipts, such as "ollama:qwen3:4b" or "recorded". */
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

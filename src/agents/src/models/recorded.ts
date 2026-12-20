import { createHash } from "node:crypto";

import { parseModelOutput } from "./ollama.js";
import type { ModelClient, ModelRequest, ModelResult, ModelTask } from "./types.js";

/** One recorded model reply, keyed by the exact request it answered. */
export interface RecordedReply {
  requestHash: string;
  task: ModelTask;
  model: string;
  /** The model's raw text output, replayed exactly. */
  raw: string;
}

/** The key of a request: a hash of the task, system text and prompt, so any change to the prompt misses. */
export function requestKey(task: ModelTask, system: string, prompt: string): string {
  return createHash("sha256").update(`${task}\n${system}\n${prompt}`).digest("hex").slice(0, 24);
}

/**
 * Replays recorded replies, for tests and for the live site when no model can run there (ADR 0006). A request
 * with no recording fails as `not_recorded`, so the graph takes its deterministic fallback, exactly as it would
 * if a live model were down. A recorded reply goes through the same validation as a live one.
 */
export class RecordedModelClient implements ModelClient {
  readonly name = "recorded";
  private readonly replies: Map<string, RecordedReply>;

  constructor(replies: readonly RecordedReply[]) {
    this.replies = new Map(replies.map((r) => [r.requestHash, r]));
  }

  complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    const reply = this.replies.get(requestKey(request.task, request.system, request.prompt));
    if (reply === undefined) {
      return Promise.resolve({
        ok: false,
        reason: "not_recorded",
        model: this.name,
        raw: null,
        latencyMs: 0,
        message: `no recorded reply for this ${request.task} request`,
      });
    }
    return Promise.resolve(
      parseModelOutput(request.schema, reply.raw, `recorded:${reply.model}`, 0),
    );
  }
}

/** Wraps a live client and keeps every reply it gives, so a real run can be saved and replayed later. */
export class RecordingModelClient implements ModelClient {
  readonly name: string;
  readonly recorded: RecordedReply[] = [];

  constructor(private readonly inner: ModelClient) {
    this.name = `recording(${inner.name})`;
  }

  async complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    const result = await this.inner.complete(request);
    if (result.raw !== null) {
      this.recorded.push({
        requestHash: requestKey(request.task, request.system, request.prompt),
        task: request.task,
        model: result.model,
        raw: result.raw,
      });
    }
    return result;
  }
}

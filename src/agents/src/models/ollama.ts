import { z } from "zod";

import { DEFAULT_OLLAMA_URL, MODEL_ASSIGNMENTS } from "./catalogue.js";
import type { ModelClient, ModelRequest, ModelResult } from "./types.js";

export interface OllamaOptions {
  baseUrl?: string;
  /** Per-task model tags, overriding the catalogue. */
  models?: Partial<Record<keyof typeof MODEL_ASSIGNMENTS, string>>;
  timeoutMs?: number;
  /** Injected for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

const ChatResponse = z.object({ message: z.object({ content: z.string() }) });

/**
 * A local Ollama model. No key, no account: Ollama runs on the same machine. The output is constrained to the
 * request's JSON schema, then validated again here, because a constraint is not a guarantee.
 */
export class OllamaClient implements ModelClient {
  readonly name: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly models: OllamaOptions["models"];

  constructor(options: OllamaOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_OLLAMA_URL).replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.models = options.models;
    this.name = `ollama@${this.baseUrl}`;
  }

  async complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    const assignment = MODEL_ASSIGNMENTS[request.task];
    const model = this.models?.[request.task] ?? assignment.ollama;
    const label = `ollama:${model}`;
    const started = Date.now();
    const elapsed = (): number => Date.now() - started;
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = request.signal ? AbortSignal.any([request.signal, timeout]) : timeout;

    let raw: string;
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal,
        body: JSON.stringify({
          model,
          stream: false,
          format: z.toJSONSchema(request.schema),
          options: { temperature: assignment.temperature, seed: assignment.seed },
          messages: [
            { role: "system", content: request.system },
            { role: "user", content: request.prompt },
          ],
        }),
      });
      if (!response.ok) {
        return {
          ok: false,
          reason: "unavailable",
          model: label,
          raw: null,
          latencyMs: elapsed(),
          message: `Ollama answered HTTP ${response.status}`,
        };
      }
      const body = ChatResponse.safeParse(await response.json());
      if (!body.success) {
        return {
          ok: false,
          reason: "invalid_output",
          model: label,
          raw: null,
          latencyMs: elapsed(),
          message: "Ollama's response had no message content",
        };
      }
      raw = body.data.message.content;
    } catch (error) {
      const timedOut = timeout.aborted || (error instanceof Error && error.name === "TimeoutError");
      return {
        ok: false,
        reason: timedOut ? "timeout" : "unavailable",
        model: label,
        raw: null,
        latencyMs: elapsed(),
        message: error instanceof Error ? error.message : String(error),
      };
    }
    return parseModelOutput(request.schema, raw, label, elapsed());
  }
}

/** Parse and validate a model's text output. Shared by the live and recorded clients so both fail the same way. */
export function parseModelOutput<T>(
  schema: z.ZodType<T>,
  raw: string,
  model: string,
  latencyMs: number,
): ModelResult<T> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      reason: "invalid_output",
      model,
      raw,
      latencyMs,
      message: "the output is not JSON",
    };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid_output",
      model,
      raw,
      latencyMs,
      message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  }
  return { ok: true, value: parsed.data, model, raw, latencyMs };
}

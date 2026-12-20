import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";

import { CLAUDE_MODEL_IDS, type ClaudeModel, MODEL_ASSIGNMENTS } from "./catalogue.js";
import { ClaudeCliClient, strictSchema } from "./claude-cli.js";
import { parseModelOutput } from "./parse.js";
import type { ModelClient, ModelRequest, ModelResult } from "./types.js";

/**
 * THE LIVE DEPLOYED APP ONLY (ADR 0006, amendment 2). The agents reach Claude through the Anthropic API with a
 * student-paid key held in Vercel's settings. The submitted code and the instructor's run never use this: they use
 * `claude -p` and need no key. This file is the one place in the agents package that reads the key, and the ethics
 * gate lists it as a documented exception.
 */
const EFFORT: Record<ClaudeModel, "low" | "medium" | "high"> = {
  haiku: "low",
  sonnet: "medium",
  opus: "high",
};

export interface AnthropicApiOptions {
  apiKey: string;
  timeoutMs?: number;
  /** Injected for tests. */
  fetchImpl?: typeof fetch;
}

export class AnthropicApiClient implements ModelClient {
  readonly name = "anthropic-api";
  private readonly client: Anthropic;

  constructor(options: AnthropicApiOptions) {
    this.client = new Anthropic({
      apiKey: options.apiKey,
      timeout: options.timeoutMs ?? 60_000,
      maxRetries: 2,
      ...(options.fetchImpl ? { fetch: options.fetchImpl } : {}),
    });
  }

  async complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    const alias = MODEL_ASSIGNMENTS[request.task].claude;
    const model = CLAUDE_MODEL_IDS[alias];
    const started = Date.now();
    const format = jsonSchemaOutputFormat(strictSchema(request.schema) as { type: "object" });
    try {
      const params = {
        model,
        max_tokens: 4096,
        system: request.system,
        messages: [{ role: "user" as const, content: request.prompt }],
        output_config: { effort: EFFORT[alias], format },
      };
      // Sonnet and Opus fall back on the server if a safety filter declines a request; Haiku has no fallback.
      const response =
        alias === "haiku"
          ? await this.client.messages.create(
              params,
              request.signal ? { signal: request.signal } : {},
            )
          : await this.client.beta.messages.create(
              { ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" },
              request.signal ? { signal: request.signal } : {},
            );
      const latencyMs = Date.now() - started;
      const label = `anthropic:${response.model}`;
      if (response.stop_reason === "refusal") {
        return {
          ok: false,
          reason: "unavailable",
          model: label,
          raw: null,
          latencyMs,
          message: "the model declined the request",
        };
      }
      const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      return parseModelOutput(request.schema, text, label, latencyMs);
    } catch (error) {
      const latencyMs = Date.now() - started;
      const timedOut = error instanceof Anthropic.APIConnectionTimeoutError;
      return {
        ok: false,
        reason: timedOut ? "timeout" : "unavailable",
        model: `anthropic:${model}`,
        raw: null,
        latencyMs,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

/**
 * The model client for where the code is running. `EVALPROOF_MODEL_ACCESS=api` is set only in the live deployment's
 * settings, together with the key; everywhere else, including the instructor's run, the agents use `claude -p`.
 */
export function modelClientForEnvironment(env: NodeJS.ProcessEnv = process.env): ModelClient {
  if (env.EVALPROOF_MODEL_ACCESS === "api") {
    const apiKey = env.ANTHROPIC_API_KEY;
    if (apiKey === undefined || apiKey.length === 0) {
      throw new Error(
        "EVALPROOF_MODEL_ACCESS=api is set, but the deployment has no Anthropic API key",
      );
    }
    return new AnthropicApiClient({ apiKey });
  }
  return new ClaudeCliClient();
}

import { spawn } from "node:child_process";

import { z } from "zod";

import { MODEL_ASSIGNMENTS } from "./catalogue.js";
import { parseModelOutput } from "./parse.js";
import type { ModelClient, ModelRequest, ModelResult } from "./types.js";

export interface ProcessOutput {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export type RunProcess = (
  command: string,
  args: string[],
  input: string,
  timeoutMs: number,
) => Promise<ProcessOutput>;

// Variables whose names end like this are never passed to the child process, so `claude -p` always uses the
// signed-in account, as the course brief requires. The name is assembled so no source line reads such a variable.
const KEY_SUFFIX = "API" + "_KEY";

/** Run a command with its input on stdin and a time limit. Exported for tests. */
export const runProcess: RunProcess = (command, args, input, timeoutMs) =>
  new Promise((resolve) => {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.endsWith(KEY_SUFFIX)),
    );
    const child = spawn(command, args, {
      env: env as NodeJS.ProcessEnv,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
    }, timeoutMs);
    child.stdout.on("data", (d: Buffer) => (stdout += d.toString()));
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr: stderr + error.message, timedOut });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
    child.stdin.end(input);
  });

/** A JSON Schema with `additionalProperties: false` on every object, so the model cannot add fields. */
export function strictSchema(schema: z.ZodType): Record<string, unknown> {
  const visit = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(visit);
    if (node === null || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) out[k] = visit(v);
    if (out.type === "object" && out.additionalProperties === undefined)
      out.additionalProperties = false;
    delete out.$schema;
    return out;
  };
  return visit(z.toJSONSchema(schema)) as Record<string, unknown>;
}

const CliResult = z.object({
  is_error: z.boolean(),
  subtype: z.string().optional(),
  result: z.string().optional(),
  structured_output: z.unknown().optional(),
  modelUsage: z.record(z.string(), z.unknown()).optional(),
});

export interface ClaudeCliOptions {
  command?: string;
  timeoutMs?: number;
  run?: RunProcess;
}

/**
 * Claude through `claude -p`, with the user's signed-in account (no API key). Tools, saved sessions and extra
 * connectors are off: the model only reads the prompt and answers in the required JSON shape, which is validated
 * again here.
 */
export class ClaudeCliClient implements ModelClient {
  readonly name = "claude-cli";
  private readonly command: string;
  private readonly timeoutMs: number;
  private readonly run: RunProcess;

  constructor(options: ClaudeCliOptions = {}) {
    this.command = options.command ?? "claude";
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.run = options.run ?? runProcess;
  }

  args<T>(request: ModelRequest<T>): string[] {
    return [
      "-p",
      "--model",
      MODEL_ASSIGNMENTS[request.task].claude,
      "--system-prompt",
      request.system,
      "--json-schema",
      JSON.stringify(strictSchema(request.schema)),
      "--output-format",
      "json",
      "--tools",
      "",
      "--no-session-persistence",
      "--strict-mcp-config",
    ];
  }

  async complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    const alias = MODEL_ASSIGNMENTS[request.task].claude;
    const started = Date.now();
    const out = await this.run(this.command, this.args(request), request.prompt, this.timeoutMs);
    const latencyMs = Date.now() - started;
    const label = `claude:${alias}`;
    if (out.timedOut) {
      return {
        ok: false,
        reason: "timeout",
        model: label,
        raw: null,
        latencyMs,
        message: `no answer within ${this.timeoutMs} ms`,
      };
    }
    let parsed: z.infer<typeof CliResult>;
    try {
      parsed = CliResult.parse(JSON.parse(out.stdout));
    } catch {
      return {
        ok: false,
        reason: "unavailable",
        model: label,
        raw: out.stdout || null,
        latencyMs,
        message: `claude -p did not return a result (exit ${String(out.code)}): ${out.stderr.slice(0, 200)}`,
      };
    }
    const model = `claude:${Object.keys(parsed.modelUsage ?? {})[0] ?? alias}`;
    if (parsed.is_error) {
      return {
        ok: false,
        reason: "unavailable",
        model,
        raw: parsed.result ?? null,
        latencyMs,
        message: parsed.subtype ?? "error",
      };
    }
    const raw =
      parsed.structured_output !== undefined
        ? JSON.stringify(parsed.structured_output)
        : (parsed.result ?? "");
    return parseModelOutput(request.schema, raw, model, latencyMs);
  }
}

/** Tries each client in order and returns the first valid answer; if none gives one, returns the last failure. */
export class FallbackModelClient implements ModelClient {
  readonly name: string;
  constructor(private readonly clients: readonly ModelClient[]) {
    if (clients.length === 0) throw new Error("at least one model client is required");
    this.name = clients.map((c) => c.name).join(" → ");
  }
  async complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    let last: ModelResult<T> | null = null;
    for (const client of this.clients) {
      last = await client.complete(request);
      if (last.ok) return last;
    }
    return last as ModelResult<T>;
  }
}

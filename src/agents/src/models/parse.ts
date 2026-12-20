import type { z } from "zod";

import type { ModelResult } from "./types.js";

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

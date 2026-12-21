import type { TraceSpan } from "./ports.js";

/** The review steps that may call a model. The Judge, the Receipt Writer and the Consent Verifier never may. */
const MODEL_FREE = new Set(["judge", "receipt_writer", "consent_verifier", "action_coordinator"]);

export interface TraceProblem {
  traceId: string;
  spanId: string | null;
  problem: string;
}

/**
 * Check that a set of spans forms a complete trace for every trace id. Each trace has exactly one root, every
 * parent exists, no span ends before it starts, every model call sits under an agent span (never directly under the
 * root or under a model-free step), and every expected step appears. Returns the problems found; empty means complete.
 */
export function checkTrace(
  spans: readonly TraceSpan[],
  expectedSteps: Record<string, readonly string[]> = {},
): TraceProblem[] {
  const problems: TraceProblem[] = [];
  const byTrace = new Map<string, TraceSpan[]>();
  for (const s of spans) byTrace.set(s.traceId, [...(byTrace.get(s.traceId) ?? []), s]);

  for (const [traceId, list] of byTrace) {
    const ids = new Map(list.map((s) => [s.spanId, s]));
    if (ids.size !== list.length)
      problems.push({ traceId, spanId: null, problem: "two spans share an id" });
    const roots = list.filter((s) => s.parentSpanId === null);
    if (roots.length !== 1)
      problems.push({
        traceId,
        spanId: null,
        problem: `expected one root span, found ${roots.length}`,
      });
    for (const s of list) {
      if (Date.parse(s.endedAt) < Date.parse(s.startedAt))
        problems.push({ traceId, spanId: s.spanId, problem: "ends before it starts" });
      if (s.parentSpanId !== null && !ids.has(s.parentSpanId)) {
        problems.push({
          traceId,
          spanId: s.spanId,
          problem: `parent ${s.parentSpanId} is missing`,
        });
      }
      if (s.name.startsWith("model:")) {
        const parent = s.parentSpanId === null ? undefined : ids.get(s.parentSpanId);
        if (parent === undefined || parent.parentSpanId === null) {
          problems.push({
            traceId,
            spanId: s.spanId,
            problem: "a model call is not under an agent span",
          });
        } else if (MODEL_FREE.has(parent.name)) {
          problems.push({
            traceId,
            spanId: s.spanId,
            problem: `a model call is under ${parent.name}, which must not call a model`,
          });
        }
      }
    }
    for (const step of expectedSteps[traceId] ?? []) {
      if (!list.some((s) => s.name === step))
        problems.push({ traceId, spanId: null, problem: `step ${step} left no span` });
    }
  }
  return problems;
}

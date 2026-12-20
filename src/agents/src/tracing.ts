import type { TracePort, TraceSpan } from "./ports.js";

/**
 * Records one span per agent step and per model call, in OpenTelemetry's shape (trace id, span id, parent).
 * Span ids are numbered in order, so the same review always produces the same span tree. A failure to store a span
 * never changes a verdict: it is counted, and the count is part of the review's trace attributes.
 */
export class Tracer {
  private next = 1;
  failures = 0;
  readonly spans: TraceSpan[] = [];

  constructor(
    readonly traceId: string,
    private readonly port: TracePort,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async span<T>(
    name: string,
    parentSpanId: string | null,
    input: unknown,
    run: (spanId: string) => Promise<{ output: T; attributes?: TraceSpan["attributes"] }>,
  ): Promise<T> {
    const spanId = `s${String(this.next++).padStart(3, "0")}`;
    const startedAt = this.clock().toISOString();
    try {
      const { output, attributes } = await run(spanId);
      await this.store({
        spanId,
        parentSpanId,
        name,
        startedAt,
        status: "ok",
        input,
        output,
        attributes,
      });
      return output;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.store({
        spanId,
        parentSpanId,
        name,
        startedAt,
        status: "error",
        input,
        output: { error: message },
      });
      throw error;
    }
  }

  private async store(s: {
    spanId: string;
    parentSpanId: string | null;
    name: string;
    startedAt: string;
    status: TraceSpan["status"];
    input: unknown;
    output: unknown;
    attributes?: TraceSpan["attributes"] | undefined;
  }): Promise<void> {
    const span: TraceSpan = {
      traceId: this.traceId,
      spanId: s.spanId,
      parentSpanId: s.parentSpanId,
      name: s.name,
      status: s.status,
      startedAt: s.startedAt,
      endedAt: this.clock().toISOString(),
      attributes: s.attributes ?? {},
      input: s.input,
      output: s.output,
    };
    this.spans.push(span);
    try {
      await this.port.record(span);
    } catch {
      this.failures += 1;
    }
  }
}

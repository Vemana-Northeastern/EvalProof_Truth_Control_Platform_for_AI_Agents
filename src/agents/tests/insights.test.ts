import { describe, expect, it } from "vitest";

import {
  analyseIncidents,
  checkTrace,
  computeReport,
  generateScenarios,
  interpretPolicy,
  MemorySealedStore,
  MemoryTrace,
  reviewAction,
  reviewDraft,
  type ReviewResult,
  templateNarrative,
  type TraceSpan,
  Tracer,
  writeReport,
} from "../src/index.js";
import { company, NOW, ORDER_1042, request, ScriptedModel } from "./fixtures.js";

async function reviews(drafts: string[]): Promise<{ result: ReviewResult; at: string }[]> {
  const out: { result: ReviewResult; at: string }[] = [];
  for (const [i, draft] of drafts.entries()) {
    const at = `2026-12-20T1${i}:00:00.000Z`;
    out.push({
      result: await reviewDraft(request(draft, { reviewId: `rev-${i}`, now: at }), {
        ports: company(),
        model: null,
      }),
      at,
    });
  }
  return out;
}

const staffDeps = (model: ScriptedModel | null, trace = new MemoryTrace()) => ({
  model,
  tracer: new Tracer("staff-job", trace),
  trace,
});

const WRONG_DATE = "Your order #1042 was delivered on December 12.";
const INVENTED = "I've refunded $40 to your card.";
const CORRECT = "Your order #1042 was delivered on December 10.";

describe("Incident Analyst (Sonnet): code groups and counts, the model names the likely cause", () => {
  it("turns a mistake repeated at least three times into one incident, and leaves one-offs alone", async () => {
    const seen = await reviews([WRONG_DATE, WRONG_DATE, INVENTED, WRONG_DATE, CORRECT]);
    const model = new ScriptedModel({
      analyse_incident: () => ({
        title: "Wrong delivery dates for order #1042",
        likelyCause: "The bot may be reading the shipping date instead of the delivery date.",
      }),
    });
    const { incidents, calls } = await analyseIncidents(staffDeps(model), null, {
      workspaceId: "ws-northwind",
      reviews: seen,
    });
    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({
      code: "EP-2",
      count: 3,
      reviewIds: ["rev-0", "rev-1", "rev-3"],
      firstSeen: "2026-12-20T10:00:00.000Z",
      lastSeen: "2026-12-20T13:00:00.000Z",
      causeBy: "model",
    });
    expect(calls).toHaveLength(1);
  });

  it("a cause with a number that is not in the facts is replaced by an honest 'not yet known'", async () => {
    const seen = await reviews([WRONG_DATE, WRONG_DATE, WRONG_DATE]);
    const model = new ScriptedModel({
      analyse_incident: () => ({
        title: "Wrong dates",
        likelyCause: "A deploy 14 days ago broke the date lookup.",
      }),
    });
    const { incidents } = await analyseIncidents(staffDeps(model), null, {
      workspaceId: "ws-northwind",
      reviews: seen,
    });
    expect(incidents[0]).toMatchObject({
      causeBy: "template",
      likelyCause: "Not yet known; it needs a person to look at the examples.",
    });
  });

  it("never makes an incident from information-only findings (EP-10)", async () => {
    const seen = await reviews([
      "I think this jacket is great.",
      "I think this jacket is great.",
      "I think this jacket is great.",
    ]);
    const { incidents } = await analyseIncidents(staffDeps(null), null, {
      workspaceId: "ws-northwind",
      reviews: seen,
    });
    expect(incidents).toEqual([]);
  });
});

describe("Report Writer (Sonnet): code computes every figure, the model writes the words", () => {
  it("computes the figures from the reviews, including the truth score with its counts", async () => {
    const seen = await reviews([WRONG_DATE, INVENTED, CORRECT, CORRECT]);
    const data = computeReport({
      workspaceId: "ws-northwind",
      from: "2026-12-20",
      to: "2026-12-21",
      reviews: seen.map((s) => s.result),
    });
    expect(data).toMatchObject({
      reviews: 4,
      outcomes: { PASS: 2, FIX: 1, HOLD: 1 },
      holdRatePercent: "25.0",
      findingsByCode: { "EP-1": 1, "EP-2": 1 },
    });
    expect(data.claims.verified + data.claims.contradicted + data.claims.notVerifiable).toBe(
      data.claims.checked,
    );
    expect(data.truthScorePercent).toBe(
      ((data.claims.verified / (data.claims.verified + data.claims.contradicted)) * 100).toFixed(1),
    );
  });

  it("uses the model's text only when every number in it is a computed figure", async () => {
    const seen = await reviews([WRONG_DATE, INVENTED, CORRECT, CORRECT]);
    const data = computeReport({
      workspaceId: "ws-northwind",
      from: "2026-12-20",
      to: "2026-12-21",
      reviews: seen.map((s) => s.result),
    });
    const good = await writeReport(
      staffDeps(
        new ScriptedModel({
          write_report: () => ({
            narrative:
              "4 replies were reviewed and 1 was held (25.0%). Start with the invented refund.",
          }),
        }),
      ),
      null,
      data,
    );
    expect(good.narrativeBy).toBe("model");
    const rounded = await writeReport(
      staffDeps(
        new ScriptedModel({
          write_report: () => ({
            narrative: "About 25% of replies were held, roughly 30% worse than last week.",
          }),
        }),
      ),
      null,
      data,
    );
    expect(rounded).toMatchObject({ narrativeBy: "template", narrative: templateNarrative(data) });
  });

  it("does not let parts of a date pass as counts", async () => {
    const seen = await reviews([CORRECT]);
    const data = computeReport({
      workspaceId: "ws-northwind",
      from: "2026-12-20",
      to: "2026-12-21",
      reviews: seen.map((s) => s.result),
    });
    const r = await writeReport(
      staffDeps(
        new ScriptedModel({
          write_report: () => ({ narrative: "12 replies were held between the reporting dates." }),
        }),
      ),
      null,
      data,
    );
    expect(r.narrativeBy).toBe("template");
  });
});

describe("every step leaves a trace", () => {
  it("a customer review's trace is complete, with each step and each model call under its agent", async () => {
    const ports = company();
    const model = new ScriptedModel({
      coordinate: () => ({ subjectRecordId: null, intent: "x", specialists: [] }),
      extract_claims: () => ({ claims: [] }),
      correction: () => ({ message: "Please fix the delivery date so it matches the records." }),
    });
    await reviewDraft(request(WRONG_DATE), { ports, model });
    expect(
      checkTrace(ports.trace.spans, {
        "review-rev-1-1": [
          "review",
          "coordinator",
          "claim_extractor",
          "evidence_finder",
          "fact_checker",
          "judge",
          "corrector",
          "receipt_writer",
          "handoff",
        ],
      }),
    ).toEqual([]);
  });

  it("an action review's trace is complete", async () => {
    const ports = company();
    await reviewAction(
      {
        workspaceId: "ws-northwind",
        conversationId: "conv-1",
        scope: "base",
        actionRequestId: "act-1",
        phase: "request",
        kind: "refund",
        details: { orderId: "#1042", amountCents: 4000 },
        targetRecordId: "#1042",
        simulated: false,
        now: NOW,
        staffApprovedBy: null,
      },
      { ports },
    );
    expect(
      checkTrace(ports.trace.spans, {
        "action-act-1-request": [
          "action_review",
          "action_coordinator",
          "evidence_finder",
          "consent_verifier",
          "receipt_writer",
        ],
      }),
    ).toEqual([]);
  });

  it("each staff agent runs in its own span, with its model calls under it", async () => {
    const trace = new MemoryTrace();
    const deps = staffDeps(
      new ScriptedModel({
        interpret_policy: () => ({ candidates: [] }),
        generate_scenarios: () => ({ scenarios: [] }),
        write_report: () => ({ narrative: "0 replies were reviewed in this period." }),
      }),
      trace,
    );
    await deps.tracer.span("staff_job", null, {}, async (root) => {
      await interpretPolicy(deps, root, {
        id: "p",
        version: 1,
        text: "1. Returns are accepted within 30 days of delivery.",
      });
      await generateScenarios(deps, root, new MemorySealedStore(), {
        workspaceId: "ws",
        records: [ORDER_1042],
        rules: [],
        count: 1,
        now: NOW,
        idPrefix: "t",
      });
      await writeReport(
        deps,
        root,
        computeReport({ workspaceId: "ws", from: "2026-12-20", to: "2026-12-21", reviews: [] }),
      );
      return { output: null };
    });
    expect(
      checkTrace(trace.spans, {
        "staff-job": ["staff_job", "policy_interpreter", "scenario_generator", "report_writer"],
      }),
    ).toEqual([]);
    const modelSpans = trace.spans.filter((s) => s.name.startsWith("model:"));
    expect(
      modelSpans.map((s) => trace.spans.find((p) => p.spanId === s.parentSpanId)?.name),
    ).toEqual(["policy_interpreter", "scenario_generator", "report_writer"]);
  });

  it("finds a missing parent, two roots, a span that ends before it starts, and a model call under the Judge", () => {
    const span = (o: Partial<TraceSpan>): TraceSpan => ({
      traceId: "t",
      spanId: "s",
      parentSpanId: null,
      name: "review",
      status: "ok",
      startedAt: NOW,
      endedAt: NOW,
      attributes: {},
      input: null,
      output: null,
      ...o,
    });
    const problems = checkTrace(
      [
        span({ spanId: "s001" }),
        span({ spanId: "s002", name: "orphan", parentSpanId: "s999" }),
        span({ spanId: "s003", name: "second-root" }),
        span({ spanId: "s004", name: "judge", parentSpanId: "s001" }),
        span({ spanId: "s005", name: "model:correction", parentSpanId: "s004" }),
        span({
          spanId: "s006",
          name: "late",
          parentSpanId: "s001",
          endedAt: "2026-12-20T09:00:00.000Z",
        }),
      ],
      { t: ["receipt_writer"] },
    ).map((p) => p.problem);
    expect(problems).toEqual(
      expect.arrayContaining([
        "expected one root span, found 2",
        "parent s999 is missing",
        "a model call is under judge, which must not call a model",
        "ends before it starts",
        "step receipt_writer left no span",
      ]),
    );
  });
});

describe("leakage: the new staff agents see only masked, staff-side data", () => {
  it("the Incident Analyst's prompt carries masked examples, never the personal data itself", async () => {
    const seen = await reviews([
      "Please call 555-123-2002.",
      "Please call 555-123-2002.",
      "Please call 555-123-2002.",
    ]);
    const model = new ScriptedModel({
      analyse_incident: () => ({
        title: "Phone numbers shared",
        likelyCause: "The bot repeats numbers from its context.",
      }),
    });
    await analyseIncidents(staffDeps(model), null, { workspaceId: "ws-northwind", reviews: seen });
    const prompts = JSON.stringify(model.prompts);
    expect(prompts).not.toContain("555-123-2002");
    expect(prompts).toContain("***-***-2002");
  });

  it("the Report Writer's prompt holds only computed figures: no reply text and no sentences", async () => {
    const seen = await reviews([WRONG_DATE, INVENTED]);
    const model = new ScriptedModel({
      write_report: () => ({ narrative: "2 replies were reviewed in this period." }),
    });
    await writeReport(
      staffDeps(model),
      null,
      computeReport({
        workspaceId: "ws",
        from: "2026-12-20",
        to: "2026-12-21",
        reviews: seen.map((s) => s.result),
      }),
    );
    const prompt = model.prompts[0]?.prompt ?? "";
    expect(prompt).not.toContain("refunded");
    expect(prompt).not.toContain("delivered on");
  });
});

describe("real Incident Analyst and Report Writer replies, recorded and replayed", () => {
  it("replays Sonnet naming the incident's cause and writing a report whose numbers all pass the check", async () => {
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const { RecordedModelClient } = await import("../src/index.js");
    const replies = JSON.parse(
      readFileSync(
        fileURLToPath(new URL("../fixtures/recorded/insights-smoke.json", import.meta.url)),
        "utf8",
      ),
    ) as never[];
    const seen = await reviews([WRONG_DATE, WRONG_DATE, WRONG_DATE, INVENTED, CORRECT]);
    const deps = {
      model: new RecordedModelClient(replies),
      tracer: new Tracer("replay", new MemoryTrace()),
    };
    const { incidents } = await analyseIncidents(deps, null, {
      workspaceId: "ws-northwind",
      reviews: seen,
    });
    expect(incidents[0]).toMatchObject({ code: "EP-2", count: 3, causeBy: "model" });
    const data = computeReport({
      workspaceId: "ws-northwind",
      from: "2026-12-20",
      to: "2026-12-21",
      reviews: seen.map((s) => s.result),
      incidents: incidents.length,
    });
    const report = await writeReport(deps, null, data);
    expect(report.narrativeBy).toBe("model");
  });
});

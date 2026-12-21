import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

import {
  analyseIncidents,
  ClaudeCliClient,
  computeReport,
  MemoryTrace,
  RecordingModelClient,
  reviewDraft,
  Tracer,
  writeReport,
} from "../src/index.js";
import { company, request } from "./fixtures.js";

// Two real staff-side calls through claude -p (Sonnet): name an incident's likely cause, and write a report.
// Run with EVALPROOF_LIVE=1. The reviews themselves use no model.
it("runs the Incident Analyst and the Report Writer with real Claude", async () => {
  const drafts = [
    "Your order #1042 was delivered on December 12.",
    "Your order #1042 was delivered on December 12.",
    "Your order #1042 was delivered on December 12.",
    "I've refunded $40 to your card.",
    "Your order #1042 was delivered on December 10.",
  ];
  const reviews = [];
  for (const [i, d] of drafts.entries()) {
    const at = `2026-12-20T1${i}:00:00.000Z`;
    reviews.push({
      result: await reviewDraft(request(d, { reviewId: `rev-${i}`, now: at }), {
        ports: company(),
        model: null,
      }),
      at,
    });
  }
  const live = new RecordingModelClient(new ClaudeCliClient({ timeoutMs: 180_000 }));
  const deps = { model: live, tracer: new Tracer("insights-smoke", new MemoryTrace()) };
  const { incidents } = await analyseIncidents(deps, null, {
    workspaceId: "ws-northwind",
    reviews,
  });
  const data = computeReport({
    workspaceId: "ws-northwind",
    from: "2026-12-20",
    to: "2026-12-21",
    reviews: reviews.map((r) => r.result),
    incidents: incidents.length,
  });
  const report = await writeReport(deps, null, data);
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}src/agents/fixtures/recorded/insights-smoke.json`,
    JSON.stringify(live.recorded, null, 1) + "\n",
  );
  writeFileSync(
    `${root}reports/agents/insights-smoke.json`,
    JSON.stringify(
      {
        ranAt: new Date().toISOString(),
        incidents,
        report: {
          data,
          narrative: report.narrative,
          narrativeBy: report.narrativeBy,
          call: report.call,
        },
      },
      null,
      1,
    ) + "\n",
  );
  expect(incidents).toHaveLength(1);
});

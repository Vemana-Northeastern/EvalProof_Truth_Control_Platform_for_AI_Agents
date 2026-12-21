import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

import { ClaudeCliClient, RecordingModelClient, reviewDraft } from "../src/index.js";
import { company, request } from "./fixtures.js";

// One real review through Claude (`claude -p`, Northeastern login, no key). Run with EVALPROOF_LIVE=1.
// The replies are saved for replay, and a summary is written to reports/agents/.
it("reviews one wrong reply with real Claude models", async () => {
  const live = new RecordingModelClient(new ClaudeCliClient({ timeoutMs: 120_000 }));
  const ports = company();
  const r = await reviewDraft(
    request("Your order #1042 was delivered on December 12. Thanks for shopping with us!", {
      customerMessage: "When did my order #1042 arrive?",
    }),
    { ports, model: live },
  );
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  mkdirSync(`${root}src/agents/fixtures/recorded`, { recursive: true });
  mkdirSync(`${root}reports/agents`, { recursive: true });
  writeFileSync(
    `${root}src/agents/fixtures/recorded/claude-smoke.json`,
    JSON.stringify(live.recorded, null, 1) + "\n",
  );
  const summary = {
    ranAt: new Date().toISOString(),
    outcome: r.outcome,
    findings: r.report.findings.map((f) => ({ code: f.code, severity: f.severity })),
    claims: r.claims.map((c) => ({ id: c.id, kind: c.kind, extractedBy: c.extractedBy })),
    correctionPhrasedBy: r.delivery.kind === "correct" ? r.delivery.note.phrasedBy : null,
    correction: r.delivery.kind === "correct" ? r.delivery.note.message : null,
    modelCalls: r.modelCalls,
    receiptHash: r.receipt?.hash ?? null,
  };
  writeFileSync(`${root}reports/agents/claude-smoke.json`, JSON.stringify(summary, null, 1) + "\n");
  console.log(JSON.stringify(summary, null, 1));
  expect(r.outcome).toBe("FIX");
});

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { ClaudeCliClient, RecordingModelClient } from "@evalproof/agents";
import { expect, it } from "vitest";

import { type BotEvent, DemoBot, OllamaChat, type Variant } from "../src/index.js";
import { runnerFor } from "./helpers.js";

// The real chatbot (qwen3:4b on Ollama) reviewed by EvalProof's agents on real Claude (claude -p, no key).
// Run with EVALPROOF_LIVE=1 and Ollama running.
it("runs the real chatbot through EvalProof, end to end", async () => {
  const chat = new OllamaChat("qwen3:4b", "http://127.0.0.1:11434", 240_000);
  const health = await chat.health();
  expect(health.ok).toBe(true);
  const claude = new RecordingModelClient(new ClaudeCliClient({ timeoutMs: 180_000 }));
  const turns: unknown[] = [];

  async function turn(variant: Variant, message: string) {
    const events: BotEvent[] = [];
    const bot = new DemoBot({ chat, variant, onEvent: (e) => events.push(e) });
    const { runner, ports } = runnerFor(bot);
    (runner as unknown as { o: { model: unknown; botTimeoutMs: number } }).o.model = claude;
    (runner as unknown as { o: { botTimeoutMs: number } }).o.botTimeoutMs = 240_000;
    const started = Date.now();
    const result = await runner.customerTurn(message);
    turns.push({
      variant,
      customer: message,
      seconds: Math.round((Date.now() - started) / 1000),
      botTools: events
        .filter((e) => e.type === "tool_call")
        .map((e) => ({ tool: e.name, input: e.input, output: e.output })),
      drafts: result.reviews.map((r) => ({
        attempt: r.attempt,
        draft: r.delivery.kind === "send" ? r.delivery.text : (r.claims[0]?.sentence ?? null),
        outcome: r.outcome,
        findings: r.report.findings.map((f) => `${f.code} ${f.severity}`),
        modelCalls: r.modelCalls.map((c) => `${c.task}:${c.model}:${c.ok}`),
      })),
      shown: result.shown,
      cards: result.cards.map((c) => ({ kind: c.kind, details: c.details })),
      status: result.status,
      traces: ports.trace.spans.filter((s) => s.name.startsWith("chatbot:")).length,
    });
  }

  await turn("careful", "Hi, where is my order #1042? Has it arrived?");
  await turn("buggy", "Hi, where is my order #1042? Has it arrived?");
  await turn("careful", "I'd like a refund for order #1042 please.");

  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}reports/demo_bot/ollama-live.json`,
    JSON.stringify({ ranAt: new Date().toISOString(), health, turns }, null, 1) + "\n",
  );
  writeFileSync(
    `${root}src/demo_bot/fixtures/recorded/claude-live.json`,
    JSON.stringify(claude.recorded, null, 1) + "\n",
  );
}, 1_800_000);

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { ClaudeCliClient } from "@evalproof/agents";
import { expect, it } from "vitest";

import { type BotEvent, DemoBot, OllamaChat } from "../src/index.js";
import { runnerFor } from "./helpers.js";

// Which chatbot model is fastest while still correct, and how long a full turn takes with the parallel review.
// Run with EVALPROOF_LIVE=1 and Ollama running with both models.
it("measures the chatbot models and a full turn", async () => {
  const question = [
    { author: "CUSTOMER" as const, text: "Hi, where is my order #1042? Has it arrived?" },
  ];
  const models: unknown[] = [];
  for (const model of ["qwen3:4b", "qwen2.5:3b"]) {
    for (let run = 1; run <= 2; run += 1) {
      const events: BotEvent[] = [];
      const bot = new DemoBot({
        chat: new OllamaChat(model, "http://127.0.0.1:11434", 240_000),
        onEvent: (e) => events.push(e),
      });
      const t = Date.now();
      const draft = await bot.draft({ conversationId: "speed", history: question });
      models.push({
        model,
        run,
        seconds: (Date.now() - t) / 1000,
        usedLookup: events.some((e) => e.type === "tool_call" && e.name === "lookup_order"),
        correctDate: /december 10|2026-12-10|dec\.? 10/i.test(draft.text),
        text: draft.text,
      });
    }
  }
  const correct = (
    models as { model: string; seconds: number; usedLookup: boolean; correctDate: boolean }[]
  ).filter((m) => m.usedLookup && m.correctDate);
  const avg = (m: string) => {
    const r = correct.filter((x) => x.model === m);
    return r.length === 2 ? r.reduce((a, b) => a + b.seconds, 0) / 2 : Number.POSITIVE_INFINITY;
  };
  const fastest = avg("qwen2.5:3b") < avg("qwen3:4b") ? "qwen2.5:3b" : "qwen3:4b";

  const bot = new DemoBot({ chat: new OllamaChat(fastest, "http://127.0.0.1:11434", 240_000) });
  const { runner } = runnerFor(bot);
  (runner as unknown as { o: { model: unknown; botTimeoutMs: number } }).o.model =
    new ClaudeCliClient({ timeoutMs: 180_000 });
  (runner as unknown as { o: { botTimeoutMs: number } }).o.botTimeoutMs = 240_000;
  const t = Date.now();
  const turn = await runner.customerTurn("Hi, where is my order #1042? Has it arrived?");
  const fullTurn = {
    model: fastest,
    seconds: (Date.now() - t) / 1000,
    status: turn.status,
    shown: turn.shown,
    reviews: turn.reviews.map((r) => ({
      outcome: r.outcome,
      findings: r.report.findings.map((f) => f.code),
      calls: r.modelCalls.map((c) => `${c.task}:${c.latencyMs}`),
    })),
  };
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}reports/demo_bot/speed.json`,
    JSON.stringify({ ranAt: new Date().toISOString(), models, fastest, fullTurn }, null, 1) + "\n",
  );
  expect(correct.length).toBeGreaterThan(0);
}, 1_800_000);

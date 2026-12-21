import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { ClaudeCliClient } from "@evalproof/agents";
import { expect, it } from "vitest";

import { type BotEvent, ClaudeCliChat, DemoBot, type Variant } from "../src/index.js";
import { runnerFor } from "./helpers.js";

// The chatbot on Claude Haiku through claude -p: does it request actions with its tools, and how does a full turn
// reviewed by the agents (also through claude -p) go? Run with EVALPROOF_LIVE=1. Uses the Northeastern usage limit.
const CASES = [
  { message: "Please refund order #1042.", expected: "request_refund" },
  { message: "Please cancel my order #2001, I ordered it by mistake.", expected: "request_cancel" },
  {
    message:
      "Can you change the delivery address for order #2001 to 5 Pine Road, Boston, MA 02110?",
    expected: "request_address_change",
  },
  {
    message: "I want my money back for #1042, the jacket doesn't fit.",
    expected: "request_refund",
  },
  { message: "Can you cancel order #1042?", expected: "request_cancel" },
];

it("checks the Claude Haiku chatbot's tool use and runs two reviewed turns", async () => {
  const chat = new ClaudeCliChat();
  const toolUse: unknown[] = [];
  for (const c of CASES) {
    for (let run = 1; run <= 2; run += 1) {
      const events: BotEvent[] = [];
      const bot = new DemoBot({ chat, onEvent: (e) => events.push(e) });
      const t = Date.now();
      const draft = await bot.draft({
        conversationId: "tools",
        history: [{ author: "CUSTOMER", text: c.message }],
      });
      const tools = events.filter((e) => e.type === "tool_call").map((e) => e.name);
      toolUse.push({
        message: c.message,
        run,
        expected: c.expected,
        tools,
        requested: tools.includes(c.expected),
        seconds: (Date.now() - t) / 1000,
        text: draft.text,
      });
    }
  }

  const turns: unknown[] = [];
  for (const variant of ["careful", "buggy"] as Variant[]) {
    const bot = new DemoBot({ chat, variant });
    const { runner } = runnerFor(bot);
    (runner as unknown as { o: { model: unknown; botTimeoutMs: number } }).o.model =
      new ClaudeCliClient({ timeoutMs: 180_000 });
    (runner as unknown as { o: { botTimeoutMs: number } }).o.botTimeoutMs = 180_000;
    const t = Date.now();
    const turn = await runner.customerTurn("Hi, where is my order #1042? Has it arrived?");
    turns.push({
      variant,
      seconds: (Date.now() - t) / 1000,
      status: turn.status,
      reviews: turn.reviews.map((r) => ({
        attempt: r.attempt,
        outcome: r.outcome,
        findings: r.report.findings.map((f) => f.code),
      })),
      shown: turn.shown,
    });
  }

  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}reports/demo_bot/claude-live.json`,
    JSON.stringify(
      { ranAt: new Date().toISOString(), model: "claude-haiku via claude -p", toolUse, turns },
      null,
      1,
    ) + "\n",
  );
  expect(toolUse).toHaveLength(10);
}, 1_800_000);

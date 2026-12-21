import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
  ClaudeCliClient,
  ConversationRunner,
  MemoryCompanyExecutor,
  memoryPorts,
} from "@evalproof/agents";
import { expect, it } from "vitest";

import { ClaudeCliChat, DemoBot } from "../src/index.js";
import { northwindEvidence, NOW } from "./helpers.js";

// One real refund, end to end: the Haiku chatbot requests it, EvalProof shows a card, the customer confirms, the
// gate lets it run once, and the bot's report of the real result is reviewed. Run with EVALPROOF_LIVE=1.
it("runs a real refund through the gateway with the real chatbot and agents", async () => {
  const ports = memoryPorts(northwindEvidence());
  const executor = new MemoryCompanyExecutor(ports.evidence.records);
  const runner = new ConversationRunner({
    ports,
    bot: new DemoBot({ chat: new ClaudeCliChat() }),
    executor,
    actions: ports.evidence,
    model: new ClaudeCliClient({ timeoutMs: 180_000 }),
    workspaceId: "ws-northwind",
    conversationId: "live-refund",
    scope: "base",
    simulated: true,
    now: () => NOW,
    botTimeoutMs: 180_000,
  });
  const t = Date.now();
  const turn = await runner.customerTurn(
    "Hi, I'd like a refund for order #1042 please, the jacket doesn't fit.",
  );
  const card = turn.cards[0];
  const confirmed = card ? await runner.answerCard(card.actionRequestId, true) : null;
  const summary = {
    ranAt: new Date().toISOString(),
    seconds: (Date.now() - t) / 1000,
    request: {
      status: turn.status,
      shown: turn.shown,
      card: card ? { kind: card.kind, details: card.details } : null,
      reviews: turn.reviews.map((r) => ({
        outcome: r.outcome,
        findings: r.report.findings.map((f) => `${f.code}: ${f.sentence ?? ""}`),
      })),
    },
    afterConfirm: confirmed && {
      status: confirmed.status,
      shown: confirmed.shown,
      gate: confirmed.actions.map((a) => [a.phase, a.status]),
      reviews: confirmed.reviews.map((r) => ({
        outcome: r.outcome,
        findings: r.report.findings.map((f) => `${f.code}: ${f.sentence ?? ""}`),
      })),
    },
    refundsRecorded: executor.refunds,
    gateRefused: runner.gate.refused,
    actionLog: ports.evidence.actions.map((a) => [a.kind, a.status]),
  };
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}reports/demo_bot/action-flow.json`,
    JSON.stringify(summary, null, 1) + "\n",
  );
  expect(card).toBeDefined();
  expect(executor.refunds).toEqual([{ orderId: "#1042", amountCents: 4000 }]);
}, 900_000);

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

import {
  ClaudeCliClient,
  generateScenarios,
  interpretPolicy,
  MemorySealedStore,
  MemoryTrace,
  RecordingModelClient,
  Tracer,
} from "../src/index.js";
import { NOW, ORDER_1042, ORDER_2001, RULES } from "./fixtures.js";

const POLICY = `# Northwind returns policy

1. Returns are accepted within 30 days of delivery.

2. Refunds are made to the original payment method, or to a gift card if the customer asks.

3. Refunds take 5 to 7 business days to appear.

4. Shipping fees are non-refundable.

5. An order can only be cancelled or changed while its status is pending.`;

// Two real staff-side calls through claude -p: Opus reads a policy, Sonnet writes scenarios. Run with EVALPROOF_LIVE=1.
it("runs the Policy Interpreter (Opus) and the Scenario Generator (Sonnet) with real Claude", async () => {
  const live = new RecordingModelClient(new ClaudeCliClient({ timeoutMs: 180_000 }));
  const deps = { model: live, tracer: new Tracer("staff-smoke", new MemoryTrace()) };
  const policy = await interpretPolicy(deps, "root", { id: "policy-nw", version: 1, text: POLICY });
  const sealed = new MemorySealedStore();
  const scenarios = await generateScenarios(deps, "root", sealed, {
    workspaceId: "ws-northwind",
    records: [ORDER_1042, ORDER_2001],
    rules: RULES,
    count: 6,
    now: NOW,
    idPrefix: "smoke",
  });
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  writeFileSync(
    `${root}src/agents/fixtures/recorded/staff-smoke.json`,
    JSON.stringify(live.recorded, null, 1) + "\n",
  );
  const summary = {
    ranAt: new Date().toISOString(),
    policy: {
      call: policy.call,
      candidates: policy.candidates.map((c) => ({ clauseIndex: c.clauseIndex, body: c.body })),
      refused: policy.refused,
    },
    scenarios: {
      call: scenarios.call,
      kept: scenarios.cases.map((c) => ({
        label: c.label,
        customerMessage: c.customerMessage,
        subjectRecordId: c.subjectRecordId,
      })),
      refused: scenarios.refused,
    },
  };
  writeFileSync(`${root}reports/agents/staff-smoke.json`, JSON.stringify(summary, null, 1) + "\n");
  expect(policy.call?.ok).toBe(true);
  expect(scenarios.call?.ok).toBe(true);
});

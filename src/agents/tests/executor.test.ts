import { type RecordFacts } from "@evalproof/engine";
import { describe, expect, it, vi } from "vitest";

import {
  type ActionExecutorPort,
  type ActionReviewResult,
  ConversationRunner,
  GatedExecutor,
  MemoryCompanyExecutor,
} from "../src/index.js";
import { company, NOW, ORDER_1042, ORDER_2001, ScriptedBot, say } from "./fixtures.js";

const REFUND = { orderId: "#1042", amountCents: 4000, payment: { method: "visa", last4: "4242" } };
const approval = (
  id: string,
  status: ActionReviewResult["status"] = "APPROVED_TO_RUN",
  phase: ActionReviewResult["phase"] = "execute",
): ActionReviewResult => ({
  actionRequestId: id,
  phase,
  status,
  findings: [],
  reasons: [],
  card: null,
  receipt: null,
  traceId: "t",
});
const input = (id: string, details = REFUND) => ({
  actionRequestId: id,
  kind: "refund" as const,
  details,
  targetRecordId: "#1042",
});

describe("the gated executor: nothing runs without the gateway's approval (FR-ACT-1)", () => {
  it("refuses an action with no approval, with changed details, or a second time", async () => {
    const inner = vi.fn<ActionExecutorPort["execute"]>(() => Promise.resolve({ ok: true }));
    const gate = new GatedExecutor({ execute: inner });
    expect(await gate.execute(input("a1"))).toMatchObject({ ok: false, errorKind: "not_approved" });

    gate.approve(approval("a1"), REFUND);
    expect(await gate.execute(input("a1", { ...REFUND, amountCents: 4500 }))).toMatchObject({
      ok: false,
    });
    expect(await gate.execute(input("a1"))).toEqual({ ok: true });
    expect(await gate.execute(input("a1"))).toMatchObject({
      ok: false,
      message: "this approval has already been used",
    });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(gate.refused.map((r) => r.reason)).toEqual([
      "the gateway has not approved this action",
      "the details differ from the ones the gateway approved",
      "this approval has already been used",
    ]);
  });

  it("ignores anything but an approval to run in the execute phase", async () => {
    const inner = vi.fn<ActionExecutorPort["execute"]>(() => Promise.resolve({ ok: true }));
    const gate = new GatedExecutor({ execute: inner });
    gate.approve(approval("a1", "AWAITING_CONSENT", "request"), REFUND);
    gate.approve(approval("a2", "AWAITING_STAFF"), REFUND);
    gate.approve(approval("a3", "BLOCKED"), REFUND);
    for (const id of ["a1", "a2", "a3"]) expect((await gate.execute(input(id))).ok).toBe(false);
    expect(inner).not.toHaveBeenCalled();
  });
});

describe("the demo company's records really change", () => {
  const records = () =>
    new Map<string, RecordFacts>([
      ["#1042", ORDER_1042],
      ["#2001", ORDER_2001],
    ]);

  it("cancels a pending order, and refuses to cancel a delivered one with a real error", async () => {
    const r = records();
    const ex = new MemoryCompanyExecutor(r);
    expect(
      await ex.execute({
        actionRequestId: "x",
        kind: "cancel",
        details: { orderId: "#2001" },
        targetRecordId: "#2001",
      }),
    ).toEqual({ ok: true });
    expect(r.get("#2001")?.status).toBe("cancelled");
    expect(
      await ex.execute({
        actionRequestId: "y",
        kind: "cancel",
        details: { orderId: "#1042" },
        targetRecordId: "#1042",
      }),
    ).toMatchObject({ ok: false, errorKind: "not_allowed" });
  });

  it("records refunds and address changes, and refuses a refund larger than the order", async () => {
    const ex = new MemoryCompanyExecutor(records());
    expect((await ex.execute(input("r1"))).ok).toBe(true);
    expect((await ex.execute(input("r2", { ...REFUND, amountCents: 9_999_999 }))).ok).toBe(false);
    expect(
      (
        await ex.execute({
          actionRequestId: "m",
          kind: "modify_address",
          details: { orderId: "#2001", address: "5 Pine Road" },
          targetRecordId: "#2001",
        })
      ).ok,
    ).toBe(true);
    expect(ex.refunds).toEqual([{ orderId: "#1042", amountCents: 4000 }]);
    expect(ex.addresses.get("#2001")).toBe("5 Pine Road");
  });
});

describe("a cancellation end to end: card, confirm, the record changes once, and the bot's report is checked", () => {
  it("cancels order #2001 through the gate, and the next review reads the real result", async () => {
    const ports = company();
    const executor = new MemoryCompanyExecutor(ports.evidence.records);
    const bot = new ScriptedBot(
      [
        say("I can cancel order #2001 once you confirm.", [
          { kind: "cancel", details: { orderId: "#2001" }, targetRecordId: "#2001" },
        ]),
      ],
      [say("Your order #2001 has been cancelled.")],
    );
    const runner = new ConversationRunner({
      ports,
      bot,
      executor,
      actions: ports.evidence,
      model: null,
      workspaceId: "ws-northwind",
      conversationId: "conv-cancel",
      scope: "base",
      simulated: true,
      now: () => NOW,
    });
    const turn = await runner.customerTurn("Please cancel order #2001.");
    expect(turn.cards).toHaveLength(1);
    expect(ports.evidence.records.get("#2001")?.status).toBe("pending");

    const done = await runner.answerCard(turn.cards[0]?.actionRequestId ?? "", true);
    expect(ports.evidence.records.get("#2001")?.status).toBe("cancelled");
    expect(done.status).toBe("delivered");
    expect(done.shown.at(-1)).toEqual({
      author: "BOT",
      text: "Your order #2001 has been cancelled.",
    });
    expect(runner.gate.refused).toEqual([]);

    await runner.answerCard(turn.cards[0]?.actionRequestId ?? "", true);
    expect(ports.evidence.actions.filter((a) => a.status === "EXECUTED_OK")).toHaveLength(1);
  });
});

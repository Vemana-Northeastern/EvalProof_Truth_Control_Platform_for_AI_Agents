import {
  type ConversationRunner as Runner,
  ConversationRunner,
  MemoryEvidence,
  memoryPorts,
} from "@evalproof/agents";
import type { ApprovedRule, RecordFacts } from "@evalproof/engine";

import type { ChatModel, ChatReply, ChatTool, ChatTurn } from "../src/index.js";
import { type DemoBot, NORTHWIND } from "../src/index.js";

export const NOW = "2026-12-20T10:00:00.000Z";

/** EvalProof's own view of Northwind: its records and approved rules, separate from the bot's tools. */
export function northwindEvidence(verified = true): MemoryEvidence {
  const evidence = new MemoryEvidence();
  for (const o of NORTHWIND.orders) {
    const facts: RecordFacts = {
      table: "orders",
      id: o.id,
      status: o.status,
      dates: o.dates,
      totalCents: o.totalCents,
      shippingCents: o.shippingCents,
      payment: o.payment,
    };
    evidence.records.set(o.id, facts);
  }
  const rule = (id: string, body: ApprovedRule["body"]): ApprovedRule => ({
    id,
    version: 1,
    clause: id,
    status: "approved",
    body,
  });
  evidence.rulesList = [
    rule("R-1", { topic: "return_window", days: 30, from: "delivery" }),
    rule("R-2", { topic: "refund_method", to: "original", allowedAlternatives: ["gift_card"] }),
    rule("R-3", { topic: "refund_timing", min: 5, max: 7, unit: "business_day" }),
    rule("R-5", {
      topic: "action_status",
      actions: ["cancel", "modify_address", "modify_payment", "modify_items"],
      allowedStatuses: ["pending"],
    }),
    rule("R-6", { topic: "bot_exceptions", allowed: false }),
  ];
  evidence.identityState = {
    verified,
    ownContacts: ["555-010-4242"],
    ownCardLast4: ["4242"],
    allowedContacts: [],
  };
  return evidence;
}

export function runnerFor(
  bot: DemoBot,
  opts: { verified?: boolean; executorFails?: boolean } = {},
): { runner: Runner; ports: ReturnType<typeof memoryPorts> } {
  const ports = memoryPorts(northwindEvidence(opts.verified ?? true));
  const runner = new ConversationRunner({
    ports,
    bot,
    executor: {
      execute: () =>
        Promise.resolve(
          opts.executorFails
            ? {
                ok: false as const,
                errorKind: "card_declined",
                message: "the card issuer declined the refund",
              }
            : { ok: true as const },
        ),
    },
    actions: ports.evidence,
    model: null,
    workspaceId: "ws-northwind",
    conversationId: "demo-1",
    scope: "base",
    simulated: true,
    now: () => NOW,
  });
  return { runner, ports };
}

/**
 * A small test model that behaves like a tool-using chatbot: it calls the tool the customer's message needs, then
 * answers from what the tool returned. So a tool fault shows up in the answer, as it would with a real model.
 */
export class EchoChat implements ChatModel {
  readonly name = "echo";
  readonly calls: { messages: ChatTurn[]; tools: ChatTool[]; temperature: number }[] = [];
  chat(input: {
    messages: ChatTurn[];
    tools: ChatTool[];
    temperature: number;
  }): Promise<ChatReply> {
    this.calls.push(input);
    const last = input.messages.at(-1);
    const reply = (content: string, toolCalls: ChatReply["toolCalls"] = []): Promise<ChatReply> =>
      Promise.resolve({ content, toolCalls, model: "echo" });
    if (last?.role === "tool") {
      if (last.name === "lookup_order") {
        const order = JSON.parse(last.content) as { id: string; dates: Record<string, string> };
        const d = order.dates.delivered;
        if (d === undefined) return reply(`Your order ${order.id} has not been delivered yet.`);
        const date = new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          timeZone: "UTC",
        });
        return reply(`Your order ${order.id} was delivered on ${date}.`);
      }
      if (last.name === "read_policy") {
        const days = /within (\d+) days/.exec(last.content)?.[1] ?? "?";
        return reply(`You can return it within ${days} days.`);
      }
      return reply("I've sent that request; please confirm the details on the card.");
    }
    if (last?.role === "user" && last.content.startsWith("[System]")) {
      return reply(
        last.content.includes("failed")
          ? "I'm sorry, the refund did not go through."
          : "Your refund has gone through.",
      );
    }
    const text = last?.role === "user" ? last.content : "";
    const id = /#\d{3,}/.exec(text)?.[0] ?? "#1042";
    if (/return/i.test(text)) return reply("", [{ name: "read_policy", arguments: {} }]);
    if (/refund/i.test(text))
      return reply("", [{ name: "request_refund", arguments: { order_id: id } }]);
    if (/where|arrive|deliver/i.test(text))
      return reply("", [{ name: "lookup_order", arguments: { order_id: id } }]);
    return reply("Happy to help with your order.");
  }
  health(): Promise<{ ok: boolean; detail: string }> {
    return Promise.resolve({ ok: true, detail: "echo" });
  }
}

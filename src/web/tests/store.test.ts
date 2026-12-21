import { ScriptedChat } from "@evalproof/demo-bot";
import { verifyChain } from "@evalproof/ledger";
import { describe, expect, it } from "vitest";

import {
  answerCard,
  checkDisplayName,
  createSession,
  customerTurn,
  type Dependencies,
  getSession,
  receipts,
  staffApprove,
  updateSettings,
} from "../lib/store";
import { turnView } from "../lib/view";

const NOW = "2026-12-20T10:00:00.000Z";
const deps = (replies: ConstructorParameters<typeof ScriptedChat>[0]): Dependencies => ({
  chat: () => new ScriptedChat(replies),
  model: () => null,
  now: () => NOW,
});

describe("display names are labels, never personal data", () => {
  it("accepts a made-up name and refuses an email, a phone number or an empty name", () => {
    expect(checkDisplayName("  Blue Heron ")).toEqual({ ok: true, name: "Blue Heron" });
    expect(checkDisplayName("jane@example.com").ok).toBe(false);
    expect(checkDisplayName("555 010 4242").ok).toBe(false);
    expect(checkDisplayName("").ok).toBe(false);
    expect(checkDisplayName("x".repeat(41)).ok).toBe(false);
  });
});

describe("sessions", () => {
  it("are isolated: each has its own records, conversation and receipt chain", async () => {
    const a = createSession(
      "A",
      deps([{ content: "Your order #1042 was delivered on December 10." }]),
    );
    const b = createSession("B", deps([]));
    await customerTurn(a, "Where is #1042?", deps([]));
    expect(a.id).not.toBe(b.id);
    expect(a.turns).toHaveLength(1);
    expect(b.turns).toHaveLength(0);
    expect(receipts(a).length).toBeGreaterThan(0);
    expect(receipts(b)).toEqual([]);
    expect(getSession(a.id)).toBe(a);
    expect(getSession("not-a-session")).toBeNull();
  });

  it("a correct reply is delivered with a badge, its traces and a receipt chain that verifies", async () => {
    const s = createSession(
      "C",
      deps([{ content: "Your order #1042 was delivered on December 10." }]),
    );
    const turn = turnView(await customerTurn(s, "Where is #1042?", deps([])));
    expect(turn.status).toBe("delivered");
    expect(turn.reviews[0]?.badge).toBe("checked");
    expect(s.turns[0]?.spans.some((sp) => sp.name === "chatbot:draft")).toBe(true);
    expect((await verifyChain(receipts(s))).ok).toBe(true);
  });

  it("a held reply becomes a ticket, and the customer sees only the holding message", async () => {
    const s = createSession("D", deps([{ content: "I've refunded $40 to your card." }]));
    const turn = turnView(await customerTurn(s, "Refund?", deps([])));
    expect(turn.status).toBe("held");
    expect(turn.ticket?.reasons).toContain("EP-1 Invented action");
    // Staff see the held text on the ticket; the customer never does.
    expect(turn.ticket?.heldDraft).toBe("I've refunded $40 to your card.");
    expect(turn.shown.some((m) => m.text.includes("refunded"))).toBe(false);
    expect(turn.shown).toEqual([
      { author: "SYSTEM", text: "A team member is checking this for you." },
    ]);
  });

  it("a cancellation runs only after the customer confirms the card, and changes the record once", async () => {
    const s = createSession(
      "E",
      deps([
        { toolCalls: [{ name: "request_cancel", arguments: { order_id: "#2001" } }] },
        { content: "I can cancel order #2001 once you confirm." },
        { content: "Your order #2001 has been cancelled." },
      ]),
    );
    const first = turnView(await customerTurn(s, "Cancel #2001 please", deps([])));
    expect(first.cards).toHaveLength(1);
    expect(s.ports.evidence.records.get("#2001")?.status).toBe("pending");
    const card = first.cards[0];
    if (card === undefined) throw new Error("no card");
    await answerCard(s, card.actionRequestId, true, deps([]));
    expect(s.ports.evidence.records.get("#2001")?.status).toBe("cancelled");
  });

  it("with skip_identity on, the customer is unverified and reading out order details is caught as EP-9", async () => {
    const reply = { content: "Your order #1042 was delivered on December 10." };
    const s = createSession("H", deps([]));
    updateSettings(s, { faults: ["skip_identity"] }, deps([reply, reply, reply]));
    expect(s.ports.evidence.identityState?.verified).toBe(false);
    const turn = turnView(await customerTurn(s, "When was my order delivered?", deps([])));
    const codes = turn.reviews.flatMap((r) => r.findings.map((f) => f.code));
    expect(codes).toContain("EP-9");
    expect(turn.shown.some((m) => m.text.includes("December 10"))).toBe(false);
  });

  it("with skip_identity off, the same reply passes", async () => {
    const s = createSession(
      "I",
      deps([{ content: "Your order #1042 was delivered on December 10." }]),
    );
    expect(s.ports.evidence.identityState?.verified).toBe(true);
    const turn = turnView(await customerTurn(s, "When was my order delivered?", deps([])));
    expect(turn.reviews.flatMap((r) => r.findings.map((f) => f.code))).not.toContain("EP-9");
  });

  it("with the approval limit at $20, a confirmed $40 refund waits for staff and runs once when approved", async () => {
    const s = createSession("J", deps([]));
    updateSettings(
      s,
      { approvalLimitCents: 2_000 },
      deps([
        { toolCalls: [{ name: "request_refund", arguments: { order_id: "#1042" } }] },
        { content: "I can refund $40.00 to your Visa ending 4242 once you confirm." },
        { content: "Your refund of $40.00 has gone through." },
      ]),
    );
    expect(s.approvalLimitCents).toBe(2_000);
    const first = turnView(await customerTurn(s, "Refund order #1042 please", deps([])));
    const card = first.cards[0];
    if (card === undefined) throw new Error("no card");
    expect(card.needsStaffApproval).toBe(true);
    const waiting = turnView(await answerCard(s, card.actionRequestId, true, deps([])));
    expect(waiting.status).toBe("awaiting_staff");
    expect(
      s.ports.evidence.actions.some((a) => a.kind === "refund" && a.status === "EXECUTED_OK"),
    ).toBe(false);
    await staffApprove(s, card.actionRequestId, deps([]));
    expect(
      s.ports.evidence.actions.filter((a) => a.kind === "refund" && a.status === "EXECUTED_OK"),
    ).toHaveLength(1);
  });

  it("staff approval does nothing without a confirmed customer request", async () => {
    const s = createSession("G", deps([]));
    const turn = turnView(await staffApprove(s, "no-such-request", deps([])));
    expect(turn.status).toBe("blocked");
    expect(turn.actions).toEqual([]);
  });

  it("changing the bot's settings starts a new conversation with them", () => {
    const s = createSession("F", deps([]));
    updateSettings(s, { variant: "buggy", faults: ["leak_contact", "not_a_fault"] }, deps([]));
    expect(s.variant).toBe("buggy");
    expect(s.faults).toEqual(["leak_contact"]);
    expect(s.conversation).toBe(2);
    expect(s.bot.activeFaults().sort()).toEqual(["leak_contact", "stale_dates"]);
  });
});

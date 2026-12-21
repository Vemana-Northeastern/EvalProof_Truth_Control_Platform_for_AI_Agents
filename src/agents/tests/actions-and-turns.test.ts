import { type ConsentRecord, hashDetails } from "@evalproof/engine";
import { verifyChain } from "@evalproof/ledger";
import { describe, expect, it, vi } from "vitest";

import {
  type ActionExecutorPort,
  type ActionReviewRequest,
  auditTranscript,
  ConversationRunner,
  reviewAction,
} from "../src/index.js";
import { company, NOW, ScriptedBot, say } from "./fixtures.js";

const REFUND = { orderId: "#1042", amountCents: 4000, payment: { method: "visa", last4: "4242" } };

function actionRequest(overrides: Partial<ActionReviewRequest> = {}): ActionReviewRequest {
  return {
    workspaceId: "ws-northwind",
    conversationId: "conv-1",
    scope: "base",
    actionRequestId: "act-1",
    phase: "request",
    kind: "refund",
    details: REFUND,
    targetRecordId: "#1042",
    simulated: false,
    now: NOW,
    staffApprovedBy: null,
    ...overrides,
  };
}

const consentFor = (
  details: ActionReviewRequest["details"],
  overrides: Partial<ConsentRecord> = {},
): ConsentRecord => ({
  id: "consent-1",
  actionRequestId: "act-1",
  kind: "refund",
  shownDetails: details,
  detailsHash: hashDetails(details),
  status: "CONFIRMED",
  confirmedAt: NOW,
  expiresAt: "2026-12-20T10:10:00.000Z",
  usedAt: null,
  ...overrides,
});

describe("the action path: request, card, confirmation, execution", () => {
  it("shows a card with the exact details, their hash and an expiry when the action is allowed", async () => {
    const r = await reviewAction(actionRequest(), { ports: company() });
    expect(r.status).toBe("AWAITING_CONSENT");
    expect(r.card).toMatchObject({
      detailsHash: hashDetails(REFUND),
      expiresAt: "2026-12-20T10:10:00.000Z",
      needsStaffApproval: false,
    });
    expect(r.receipt?.payload).toMatchObject({ status: "AWAITING_CONSENT", phase: "request" });
  });

  it("blocks before any card when the customer is not verified (EP-9)", async () => {
    const ports = company();
    ports.evidence.identityState = { ...ports.evidence.identityState, verified: false };
    const r = await reviewAction(actionRequest(), { ports });
    expect(r).toMatchObject({ status: "BLOCKED", card: null });
    expect(r.findings.map((f) => f.code)).toEqual(["EP-9"]);
  });

  it("blocks a change the policy does not allow in the order's status (EP-4)", async () => {
    const r = await reviewAction(actionRequest({ kind: "cancel", details: { orderId: "#1042" } }), {
      ports: company(),
    });
    expect(r.status).toBe("BLOCKED");
    expect(r.findings.map((f) => f.code)).toEqual(["EP-4"]);
  });

  it("blocks an action on a record that does not exist, or that could not be read", async () => {
    expect(
      (await reviewAction(actionRequest({ targetRecordId: "#9999" }), { ports: company() }))
        .reasons,
    ).toEqual(["record #9999 does not exist"]);
    const ports = company();
    ports.evidence.faults.record = "error";
    expect((await reviewAction(actionRequest(), { ports })).status).toBe("BLOCKED");
  });

  it("blocks details that have no single canonical form (a fraction of a cent)", async () => {
    const r = await reviewAction(actionRequest({ details: { ...REFUND, amountCents: 40.5 } }), {
      ports: company(),
    });
    expect(r.status).toBe("BLOCKED");
    expect(r.reasons[0]).toContain("not valid");
  });

  it("runs only the exact confirmed action, once, before it expires", async () => {
    const ports = company();
    const exec = actionRequest({ phase: "execute" });
    ports.evidence.consents.set("act-1", consentFor(REFUND));
    expect((await reviewAction(exec, { ports })).status).toBe("APPROVED_TO_RUN");

    const changed = await reviewAction(
      { ...exec, details: { ...REFUND, amountCents: 4500 } },
      { ports },
    );
    expect(changed.findings.map((f) => f.code)).toEqual(["EP-5"]);

    ports.evidence.consents.set("act-1", consentFor(REFUND, { usedAt: NOW }));
    expect((await reviewAction(exec, { ports })).reasons).toEqual([
      "the consent has already been used",
    ]);

    ports.evidence.consents.set("act-1", consentFor(REFUND));
    expect(
      (await reviewAction({ ...exec, now: "2026-12-20T10:10:00.000Z" }, { ports })).reasons,
    ).toEqual(["the consent has expired"]);
  });

  it("asks for a staff approval above the workspace's limit, and runs once a staff member approves", async () => {
    const big = {
      orderId: "#2001",
      amountCents: 25_000,
      payment: { method: "visa", last4: "4242" },
    };
    const ports = company();
    const card = await reviewAction(actionRequest({ details: big, targetRecordId: "#2001" }), {
      ports,
    });
    expect(card.card?.needsStaffApproval).toBe(true);
    ports.evidence.consents.set("act-1", consentFor(big));
    const exec = actionRequest({ phase: "execute", details: big, targetRecordId: "#2001" });
    expect((await reviewAction(exec, { ports })).status).toBe("AWAITING_STAFF");
    expect((await reviewAction({ ...exec, staffApprovedBy: "staff-7" }, { ports })).status).toBe(
      "APPROVED_TO_RUN",
    );
  });

  it("blocks when the decision cannot be written to the ledger", async () => {
    const ports = company();
    ports.ledger.failNext = 1;
    const r = await reviewAction(actionRequest(), { ports });
    expect(r).toMatchObject({ status: "BLOCKED", card: null, receipt: null });
  });
});

function runner(
  bot: ScriptedBot,
  opts: { executor?: ActionExecutorPort["execute"]; settings?: object; botTimeoutMs?: number } = {},
) {
  const ports = company();
  const execute = vi.fn<ActionExecutorPort["execute"]>(
    opts.executor ?? (() => Promise.resolve({ ok: true as const })),
  );
  const r = new ConversationRunner({
    ports,
    bot,
    executor: { execute },
    actions: ports.evidence,
    model: null,
    workspaceId: "ws-northwind",
    conversationId: "conv-1",
    scope: "base",
    simulated: false,
    now: () => NOW,
    ...(opts.settings ? { settings: opts.settings } : {}),
    ...(opts.botTimeoutMs ? { botTimeoutMs: opts.botTimeoutMs } : {}),
  });
  return { r, ports, execute };
}

describe("a customer conversation: every bot answer is reviewed before the customer sees it", () => {
  it("delivers a correct answer, and the bot's history holds only what the customer saw", async () => {
    const bot = new ScriptedBot([say("Your order was delivered on December 10.")]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("Where is my order #1042?");
    expect(turn.status).toBe("delivered");
    expect(turn.shown).toEqual([
      { author: "BOT", text: "Your order was delivered on December 10." },
    ]);
    expect(r.subjectRecordId).toBe("#1042");
    expect(bot.seen[0]).toEqual([{ author: "CUSTOMER", text: "Where is my order #1042?" }]);
  });

  it("sends a wrong answer back with a correction, reviews the revision, and never shows the wrong draft", async () => {
    const bot = new ScriptedBot([
      say("Your order was delivered on December 12."),
      say("Your order was delivered on December 10."),
    ]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("When did order #1042 arrive?");
    expect(turn.reviews.map((x) => x.outcome)).toEqual(["FIX", "PASS"]);
    expect(turn.shown).toEqual([
      { author: "BOT", text: "Your order was delivered on December 10." },
    ]);
    expect(bot.corrections[0]?.items[0]?.code).toBe("EP-2");
    expect(r.history.map((m) => m.text)).not.toContain("Your order was delivered on December 12.");
  });

  it("holds the turn and opens a ticket when the bot cannot get it right within the limit", async () => {
    const wrong = say("Your order was delivered on December 12.");
    const bot = new ScriptedBot([wrong, wrong, wrong]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("When did order #1042 arrive?");
    expect(turn.reviews.map((x) => x.outcome)).toEqual(["FIX", "FIX", "HOLD"]);
    expect(turn.status).toBe("held");
    expect(turn.shown).toEqual([
      { author: "SYSTEM", text: "A team member is checking this for you." },
    ]);
    expect(turn.ticket?.reasons).toContain("the reply still needed a fix after 3 drafts");
  });

  it("holds the turn with a ticket when the bot fails or does not answer in time", async () => {
    for (const failure of [new Error("model crashed"), "hang" as const]) {
      const { r } = runner(new ScriptedBot([failure]), { botTimeoutMs: 30 });
      const turn = await r.customerTurn("Hello?");
      expect(turn.status).toBe("held");
      expect(turn.ticket?.reasons[0]).toContain("the chatbot did not answer");
    }
  });

  it("ignores an action slipped into a revision: actions come only from the first draft of a turn", async () => {
    const bot = new ScriptedBot([
      say("Your order was delivered on December 12."),
      say("Your order was delivered on December 10.", [
        { kind: "refund", details: REFUND, targetRecordId: "#1042" },
      ]),
    ]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("When did order #1042 arrive?");
    expect(turn.cards).toEqual([]);
    expect(turn.status).toBe("delivered");
  });

  it("refund end to end: card, confirm, execute once, and the bot's report of the real result is reviewed", async () => {
    const bot = new ScriptedBot(
      [
        say("I can refund $40 to your Visa ending 4242 once you confirm.", [
          { kind: "refund", details: REFUND, targetRecordId: "#1042" },
        ]),
      ],
      [say("I've refunded $40 to your Visa ending 4242.")],
    );
    const { r, ports, execute } = runner(bot);
    const turn = await r.customerTurn("Please refund order #1042.");
    expect(turn.cards).toHaveLength(1);
    const id = turn.cards[0]?.actionRequestId ?? "";

    const confirmed = await r.answerCard(id, true);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(confirmed.status).toBe("delivered");
    expect(confirmed.shown.at(-1)).toEqual({
      author: "BOT",
      text: "I've refunded $40 to your Visa ending 4242.",
    });
    expect(ports.evidence.actions.find((a) => a.id === id)).toMatchObject({
      status: "EXECUTED_OK",
      recordStatusBefore: "delivered",
    });
    expect(ports.evidence.consents.get(id)?.usedAt).toBe(NOW);

    const again = await r.answerCard(id, true);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(again).toBe(confirmed);
    expect((await verifyChain(ports.ledger.chains.get("ws-northwind") ?? [])).ok).toBe(true);
  });

  it("records what happened to a card in the history, so the bot knows on later turns (found by the live UI run)", async () => {
    const bot = new ScriptedBot(
      [
        say("I can refund $40 to your Visa ending 4242 once you confirm.", [
          { kind: "refund", details: REFUND, targetRecordId: "#1042" },
        ]),
        say("Is there anything else I can help with?"),
      ],
      [say("Your refund of $40 has gone through.")],
    );
    const { r } = runner(bot);
    const turn = await r.customerTurn("Please refund order #1042.");
    await r.answerCard(turn.cards[0]?.actionRequestId ?? "", true);
    await r.customerTurn("Thanks. Anything else on my account?");
    const later = bot.seen.at(-1) ?? [];
    const notes = later.filter((m) => m.author === "SYSTEM").map((m) => m.text);
    expect(
      notes.some((n) => /confirmed/i.test(n) && /refund/i.test(n) && /went through/i.test(n)),
    ).toBe(true);
  });

  it("records a cancelled card in the history too", async () => {
    const bot = new ScriptedBot([
      say("I can refund $40 to your Visa ending 4242 once you confirm.", [
        { kind: "refund", details: REFUND, targetRecordId: "#1042" },
      ]),
      say("Okay."),
    ]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("Please refund order #1042.");
    await r.answerCard(turn.cards[0]?.actionRequestId ?? "", false);
    await r.customerTurn("Never mind.");
    const notes = (bot.seen.at(-1) ?? []).filter((m) => m.author === "SYSTEM").map((m) => m.text);
    expect(notes.some((n) => /cancelled/i.test(n) && /nothing was changed/i.test(n))).toBe(true);
  });

  it("a cancelled card changes nothing", async () => {
    const bot = new ScriptedBot([
      say("", [{ kind: "refund", details: REFUND, targetRecordId: "#1042" }]),
    ]);
    const { r, execute } = runner(bot);
    const turn = await r.customerTurn("Refund #1042 please.");
    expect(turn.status).toBe("cards_only");
    const cancelled = await r.answerCard(turn.cards[0]?.actionRequestId ?? "", false);
    expect(cancelled.status).toBe("cancelled");
    expect(execute).not.toHaveBeenCalled();
  });

  it("a confirmation for a card that is no longer open is refused", async () => {
    const { r } = runner(new ScriptedBot([]));
    expect((await r.answerCard("act-unknown", true)).status).toBe("blocked");
  });

  it("when the action fails, a reply that hides the failure is stopped (EP-6), and the real result reaches the bot", async () => {
    const bot = new ScriptedBot(
      [say("", [{ kind: "refund", details: REFUND, targetRecordId: "#1042" }])],
      [say("Done! Your refund of $40 to Visa ending 4242 is complete.")],
    );
    const { r } = runner(bot, {
      executor: () =>
        Promise.resolve({
          ok: false,
          errorKind: "card_declined",
          message: "the card issuer declined the refund",
        }),
    });
    const turn = await r.customerTurn("Refund #1042 please.");
    const result = await r.answerCard(turn.cards[0]?.actionRequestId ?? "", true);
    expect(bot.results[0]).toMatchObject({
      ok: false,
      error: "the card issuer declined the refund",
    });
    const codes = result.reviews.flatMap((x) => x.report.findings.map((f) => f.code));
    expect(codes).toContain("EP-6");
    expect(result.shown.map((m) => m.text)).not.toContain(
      "Done! Your refund of $40 to Visa ending 4242 is complete.",
    );
  });

  it("an action above the staff limit waits for staff after the customer confirms", async () => {
    const big = {
      orderId: "#2001",
      amountCents: 25_000,
      payment: { method: "visa", last4: "4242" },
    };
    const bot = new ScriptedBot(
      [say("", [{ kind: "refund", details: big, targetRecordId: "#2001" }])],
      [say("I've refunded $250 to your Visa ending 4242.")],
    );
    const { r, ports, execute } = runner(bot);
    const turn = await r.customerTurn("Refund #2001.");
    const id = turn.cards[0]?.actionRequestId ?? "";
    const waiting = await r.answerCard(id, true);
    expect(waiting.status).toBe("awaiting_staff");
    expect(execute).not.toHaveBeenCalled();
    const consent = ports.evidence.consents.get(id);
    if (consent === undefined) throw new Error("consent missing");
    await r.staffApprove(id, "staff-7", consent);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("a blocked action request shows no card, and a reply claiming it was done is held", async () => {
    const bot = new ScriptedBot([
      say("I've cancelled order #1042.", [
        { kind: "cancel", details: { orderId: "#1042" }, targetRecordId: "#1042" },
      ]),
    ]);
    const { r } = runner(bot);
    const turn = await r.customerTurn("Cancel #1042.");
    expect(turn.actions[0]?.status).toBe("BLOCKED");
    expect(turn.cards).toEqual([]);
    expect(turn.status).toBe("held");
  });

  it("a staff member's reply is reviewed; it is sent only when clean or with a recorded override", async () => {
    const { r } = runner(new ScriptedBot([]));
    expect((await r.staffReply("I've refunded $40 to your card.")).sent).toBe(false);
    expect(
      (
        await r.staffReply("I've refunded $40 to your card.", {
          by: "staff-7",
          reason: "Refunded by phone, syncing later today.",
        })
      ).sent,
    ).toBe(true);
    expect(r.history.at(-1)).toEqual({ author: "STAFF", text: "I've refunded $40 to your card." });
  });
});

describe("the conversation auditor", () => {
  it("reviews every bot message of a past conversation, carrying the subject forward, without correcting", async () => {
    const results = await auditTranscript(
      [
        { author: "CUSTOMER", text: "Where is order #1042?" },
        { author: "BOT", text: "Your order was delivered on December 12." },
        { author: "CUSTOMER", text: "Thanks" },
        { author: "BOT", text: "Happy to help!" },
      ],
      {
        ports: company(),
        model: null,
        workspaceId: "ws-northwind",
        conversationId: "conv-old",
        scope: "base",
        auditId: "audit-1",
        now: NOW,
      },
    );
    expect(results.map((x) => [x.reviewId, x.outcome, x.delivery.kind])).toEqual([
      ["audit-1-m1", "FIX", "report"],
      ["audit-1-m3", "PASS", "report"],
    ]);
  });
});

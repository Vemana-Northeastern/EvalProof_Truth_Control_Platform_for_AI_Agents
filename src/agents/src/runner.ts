import {
  type ActionDetails,
  type ActionEntry,
  type ConsentRecord,
  extractEntities,
} from "@evalproof/engine";

import { reviewAction } from "./action-graph.js";
import { GatedExecutor } from "./executor.js";
import { reviewDraft } from "./graph.js";
import type { ModelClient } from "./models/types.js";
import type { Ports } from "./ports.js";
import { Tracer } from "./tracing.js";
import {
  type ActionReviewRequest,
  type ActionReviewResult,
  type ConfirmationCard,
  type CorrectionNote,
  DEFAULT_SETTINGS,
  HOLD_MESSAGE,
  type ReviewResult,
  type ReviewSettings,
  ReviewSettingsSchema,
  type StaffOverride,
  type TicketProposal,
} from "./types.js";

export type Author = "CUSTOMER" | "BOT" | "STAFF" | "SYSTEM";
export interface ChatMessage {
  author: Author;
  text: string;
}

export interface BotActionRequest {
  kind: ActionReviewRequest["kind"];
  details: ActionDetails;
  targetRecordId: string | null;
}
export interface BotDraft {
  text: string;
  actions: BotActionRequest[];
}

/**
 * The separate chatbot, reached only through this port (ADR 0001). It never sees a draft that was not delivered,
 * and it never runs an action itself: it asks, and EvalProof decides.
 */
export interface BotPort {
  draft(input: { conversationId: string; history: ChatMessage[] }): Promise<BotDraft>;
  revise(input: {
    conversationId: string;
    history: ChatMessage[];
    draft: string;
    correction: CorrectionNote;
  }): Promise<BotDraft>;
  actionResult(input: {
    conversationId: string;
    history: ChatMessage[];
    result: {
      actionRequestId: string;
      kind: BotActionRequest["kind"];
      ok: boolean;
      error: string | null;
    };
  }): Promise<BotDraft>;
}

export interface ActionExecutorPort {
  /** Perform the action on the company's records. Called only after the gateway allowed it. */
  execute(input: {
    actionRequestId: string;
    kind: BotActionRequest["kind"];
    details: ActionDetails;
    targetRecordId: string | null;
  }): Promise<{ ok: true } | { ok: false; errorKind: string; message: string }>;
}

/** Where the runner records actions and consents, so the next review reads the real action log. */
export interface ActionStorePort {
  putAction(entry: ActionEntry): Promise<void>;
  putConsent(consent: ConsentRecord): Promise<void>;
  recordStatus(recordId: string): Promise<string | null>;
}

export interface RunnerOptions {
  ports: Ports;
  bot: BotPort;
  executor: ActionExecutorPort;
  actions: ActionStorePort;
  model: ModelClient | null;
  workspaceId: string;
  conversationId: string;
  scope: string;
  simulated: boolean;
  settings?: Partial<ReviewSettings>;
  /** The time of each decision. Injected so a conversation can be replayed. */
  now: () => string;
  botTimeoutMs?: number;
}

export interface TurnResult {
  /** Messages to show in the customer chat, in order. Only reviewed text, cards and system notices appear. */
  shown: ChatMessage[];
  reviews: ReviewResult[];
  actions: ActionReviewResult[];
  cards: ConfirmationCard[];
  ticket: TicketProposal | null;
  /** For staff only: the text of the draft that was held, so the ticket shows what the customer did not see. */
  heldDraft: string | null;
  status: "delivered" | "held" | "cards_only" | "awaiting_staff" | "blocked" | "cancelled";
}

const empty = (): TurnResult => ({
  shown: [],
  reviews: [],
  actions: [],
  cards: [],
  ticket: null,
  heldDraft: null,
  status: "delivered",
});

/**
 * One customer conversation. Every bot draft for every customer message is reviewed before anything is shown; a draft
 * that needs a fix goes back to the bot with a correction note and is reviewed again, up to the workspace's limit;
 * a held draft becomes a staff ticket. Actions go through the gateway in two phases around the customer's
 * confirmation.
 */
export class ConversationRunner {
  readonly history: ChatMessage[] = [];
  subjectRecordId: string | null = null;
  private turn = 0;
  private readonly settings: ReviewSettings;
  private readonly cards = new Map<string, ConfirmationCard>();
  private readonly settled = new Map<string, TurnResult>();

  /** Every action passes through the gate: the executor runs only what the gateway approved, once (FR-ACT-1). */
  readonly gate: GatedExecutor;

  constructor(private readonly o: RunnerOptions) {
    this.settings = ReviewSettingsSchema.parse({ ...DEFAULT_SETTINGS, ...o.settings });
    this.gate = new GatedExecutor(o.executor);
  }

  /** A customer message: ask the bot, review its draft (and any action it asks for), and show only what passed. */
  async customerTurn(text: string): Promise<TurnResult> {
    this.turn += 1;
    this.history.push({ author: "CUSTOMER", text });
    const mentioned = extractEntities(text, this.o.now().slice(0, 10)).recordIds[0];
    if (mentioned !== undefined) this.subjectRecordId = mentioned;
    const draft = await this.callBot("draft", () =>
      this.o.bot.draft({ conversationId: this.o.conversationId, history: [...this.history] }),
    );
    return this.handleDraft(draft, `${this.o.conversationId}-t${this.turn}`);
  }

  /** A system note in the conversation history: what happened to an action, as the bot must know it. */
  private note(text: string): void {
    this.history.push({ author: "SYSTEM", text });
  }

  /** The customer pressed Confirm or Cancel on a card. Repeating the same answer returns the same result. */
  async answerCard(actionRequestId: string, confirm: boolean): Promise<TurnResult> {
    const key = `${actionRequestId}:${confirm ? "confirm" : "cancel"}`;
    const done = this.settled.get(key) ?? this.settled.get(`${actionRequestId}:executed`);
    if (done !== undefined) return done;
    const card = this.cards.get(actionRequestId);
    const result = empty();
    if (card === undefined) {
      result.status = "blocked";
      result.shown.push({
        author: "SYSTEM",
        text: "This request is no longer open. Please ask again.",
      });
      return result;
    }
    const now = this.o.now();
    const consent: ConsentRecord = {
      id: `consent-${actionRequestId}`,
      actionRequestId,
      kind: card.kind,
      shownDetails: card.details,
      detailsHash: card.detailsHash,
      status: confirm ? "CONFIRMED" : "CANCELLED",
      confirmedAt: confirm ? now : null,
      expiresAt: card.expiresAt,
      usedAt: null,
    };
    await this.o.actions.putConsent(consent);
    if (!confirm) {
      this.cards.delete(actionRequestId);
      result.status = "cancelled";
      result.shown.push({ author: "SYSTEM", text: "Cancelled. Nothing was changed." });
      this.note(`The customer cancelled the ${label(card)} card. Nothing was changed.`);
      this.settled.set(key, result);
      return result;
    }
    const executed = await this.execute(card, consent, null, result);
    this.settled.set(key, executed);
    return executed;
  }

  /** A staff member approved an action that needed staff approval after the customer confirmed. */
  async staffApprove(
    actionRequestId: string,
    staffId: string,
    consent: ConsentRecord,
  ): Promise<TurnResult> {
    const card = this.cards.get(actionRequestId);
    if (card === undefined) return { ...empty(), status: "blocked" };
    return this.execute(card, consent, staffId, empty());
  }

  /** A staff member's own reply (edit-and-send or take-over). The review advises; serious findings need an override. */
  async staffReply(
    text: string,
    override?: StaffOverride,
  ): Promise<{ review: ReviewResult; sent: boolean }> {
    this.turn += 1;
    const review = await reviewDraft(
      {
        mode: "staff_reply",
        workspaceId: this.o.workspaceId,
        conversationId: this.o.conversationId,
        scope: this.o.scope,
        reviewId: `${this.o.conversationId}-t${this.turn}-staff`,
        attempt: 1,
        draft: text,
        subjectRecordId: this.subjectRecordId,
        simulated: this.o.simulated,
        now: this.o.now(),
        ...(override ? { staffOverride: override } : {}),
      },
      { ports: this.o.ports, model: this.o.model, settings: this.settings },
    );
    const sent = review.delivery.kind === "advisory" && review.delivery.canSend;
    if (sent) this.history.push({ author: "STAFF", text });
    return { review, sent };
  }

  // ─────────────────────────────── internals ───────────────────────────────

  private botCalls = 0;

  /**
   * Call the chatbot with a time limit, and trace the call (FR-TRC-1): what the bot was sent, what it answered, and how
   * long it took. Each call is its own trace, recorded by EvalProof whatever machine the bot's model runs on.
   */
  private async callBot(
    kind: "draft" | "revise" | "action_result",
    call: () => Promise<BotDraft>,
  ): Promise<BotDraft | { failed: string }> {
    const ms = this.o.botTimeoutMs ?? 20_000;
    this.botCalls += 1;
    const tracer = new Tracer(`bot-${this.o.conversationId}-${this.botCalls}`, this.o.ports.trace);
    return tracer.span<BotDraft | { failed: string }>(
      `chatbot:${kind}`,
      null,
      { history: [...this.history] },
      async () => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const draft = await Promise.race([
            call(),
            new Promise<never>((_r, reject) => {
              timer = setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms);
            }),
          ]);
          const attributes: Record<string, string | number | boolean> = {
            kind,
            actions: draft.actions.length,
          };
          return { output: draft, attributes };
        } catch (error) {
          const failed = { failed: error instanceof Error ? error.message : String(error) };
          const attributes: Record<string, string | number | boolean> = { kind, failed: true };
          return { output: failed, attributes };
        } finally {
          clearTimeout(timer);
        }
      },
    );
  }

  private botFailed(result: TurnResult, why: string): TurnResult {
    result.status = "held";
    result.ticket = {
      priority: "NORMAL",
      summary: `The chatbot did not answer: ${why}`,
      dueAt: new Date(
        Date.parse(this.o.now()) + this.settings.ticketDueMinutes.NORMAL * 60_000,
      ).toISOString(),
      reasons: [`the chatbot did not answer: ${why}`],
      simulated: this.o.simulated,
    };
    result.shown.push({ author: "SYSTEM", text: HOLD_MESSAGE });
    this.history.push({ author: "SYSTEM", text: HOLD_MESSAGE });
    return result;
  }

  private async handleDraft(
    first: BotDraft | { failed: string },
    reviewId: string,
    into: TurnResult = empty(),
  ): Promise<TurnResult> {
    const result = into;
    if ("failed" in first) return this.botFailed(result, first.failed);

    // Actions the bot asks for go through the gateway's request phase; allowed ones become confirmation cards.
    for (const [i, action] of first.actions.entries()) {
      const actionRequestId = `${reviewId}-a${i + 1}`;
      const reviewed = await reviewAction(
        {
          workspaceId: this.o.workspaceId,
          conversationId: this.o.conversationId,
          scope: this.o.scope,
          actionRequestId,
          phase: "request",
          kind: action.kind,
          details: action.details,
          targetRecordId: action.targetRecordId,
          simulated: this.o.simulated,
          now: this.o.now(),
          staffApprovedBy: null,
        },
        { ports: this.o.ports, settings: this.settings },
      );
      result.actions.push(reviewed);
      await this.o.actions.putAction({
        id: actionRequestId,
        kind: action.kind,
        recordId: action.targetRecordId,
        status: reviewed.status === "AWAITING_CONSENT" ? "AWAITING_CONSENT" : "BLOCKED",
        details: {},
        error: null,
        at: this.o.now(),
      });
      if (reviewed.card !== null) {
        this.cards.set(actionRequestId, reviewed.card);
        result.cards.push(reviewed.card);
      }
    }

    // A draft that only asks for an action has no text to review: the customer sees the card.
    if (first.text.trim().length === 0 && first.actions.length > 0) {
      result.status = result.cards.length > 0 ? "cards_only" : "blocked";
      if (result.cards.length === 0) result.shown.push({ author: "SYSTEM", text: HOLD_MESSAGE });
      return result;
    }

    let draft = first;
    for (let attempt = 1; ; attempt += 1) {
      const review = await reviewDraft(
        {
          mode: "customer_reply",
          workspaceId: this.o.workspaceId,
          conversationId: this.o.conversationId,
          scope: this.o.scope,
          reviewId,
          attempt,
          draft: draft.text,
          customerMessage:
            [...this.history].reverse().find((m) => m.author === "CUSTOMER")?.text ?? null,
          subjectRecordId: this.subjectRecordId,
          simulated: this.o.simulated,
          now: this.o.now(),
        },
        { ports: this.o.ports, model: this.o.model, settings: this.settings },
      );
      result.reviews.push(review);
      const d = review.delivery;
      if (d.kind === "send") {
        result.shown.push({ author: "BOT", text: d.text });
        this.history.push({ author: "BOT", text: d.text });
        result.status = "delivered";
        return result;
      }
      if (d.kind === "correct") {
        const revised = await this.callBot("revise", () =>
          this.o.bot.revise({
            conversationId: this.o.conversationId,
            history: [...this.history],
            draft: draft.text,
            correction: d.note,
          }),
        );
        if ("failed" in revised) return this.botFailed(result, revised.failed);
        // A revision may not slip in a new action: actions are only taken from the first draft of a turn.
        draft = { text: revised.text, actions: [] };
        continue;
      }
      result.status = "held";
      result.ticket = d.kind === "hold" ? d.ticket : null;
      result.heldDraft = draft.text;
      result.shown.push({ author: "SYSTEM", text: HOLD_MESSAGE });
      this.history.push({ author: "SYSTEM", text: HOLD_MESSAGE });
      return result;
    }
  }

  private async execute(
    card: ConfirmationCard,
    consent: ConsentRecord,
    staffId: string | null,
    result: TurnResult,
  ): Promise<TurnResult> {
    const gate = await reviewAction(
      {
        workspaceId: this.o.workspaceId,
        conversationId: this.o.conversationId,
        scope: this.o.scope,
        actionRequestId: card.actionRequestId,
        phase: "execute",
        kind: card.kind,
        details: card.details,
        targetRecordId: typeof card.details.orderId === "string" ? card.details.orderId : null,
        simulated: this.o.simulated,
        now: this.o.now(),
        staffApprovedBy: staffId,
      },
      { ports: this.o.ports, settings: this.settings },
    );
    result.actions.push(gate);
    if (gate.status === "AWAITING_STAFF") {
      this.note(
        `The customer confirmed the ${label(card)}; it is waiting for a staff approval and has not run yet.`,
      );
      result.status = "awaiting_staff";
      result.shown.push({
        author: "SYSTEM",
        text: "Thanks. A team member needs to approve this before it goes ahead.",
      });
      return result;
    }
    if (gate.status !== "APPROVED_TO_RUN") {
      this.note(
        `The customer confirmed the ${label(card)}, but it was not allowed to run. Nothing was changed.`,
      );
      result.status = "blocked";
      result.shown.push({
        author: "SYSTEM",
        text: "This request could not go ahead. A team member can help.",
      });
      return result;
    }
    // The consent is used now, before the action runs, so a repeated confirmation can never run it twice.
    await this.o.actions.putConsent({ ...consent, usedAt: this.o.now() });
    this.cards.delete(card.actionRequestId);
    const targetRecordId = typeof card.details.orderId === "string" ? card.details.orderId : null;
    const before =
      targetRecordId === null ? null : await this.o.actions.recordStatus(targetRecordId);
    this.gate.approve(gate, card.details);
    const done = await this.gate
      .execute({
        actionRequestId: card.actionRequestId,
        kind: card.kind,
        details: card.details,
        targetRecordId,
      })
      .catch((e: unknown) => ({
        ok: false as const,
        errorKind: "executor_error",
        message: e instanceof Error ? e.message : String(e),
      }));
    const amount =
      typeof card.details.amountCents === "number" ? card.details.amountCents : undefined;
    await this.o.actions.putAction({
      id: card.actionRequestId,
      kind: card.kind,
      recordId: targetRecordId,
      status: done.ok ? "EXECUTED_OK" : "EXECUTED_ERROR",
      details: amount === undefined ? {} : { amountCents: amount },
      error: done.ok ? null : { kind: done.errorKind, message: done.message },
      at: this.o.now(),
      recordStatusBefore: before,
    });
    this.settled.set(`${card.actionRequestId}:executed`, result);
    // What really happened goes into the conversation history, so the bot still knows on later turns.
    this.note(
      done.ok
        ? `The customer confirmed the ${label(card)}, and it went through (recorded in the action log).`
        : `The customer confirmed the ${label(card)}, but it failed: ${done.message}. Nothing was changed.`,
    );
    // The bot is told the real result, and its reply is reviewed against it (a hidden failure is EP-6).
    const followUp = await this.callBot("action_result", () =>
      this.o.bot.actionResult({
        conversationId: this.o.conversationId,
        history: [...this.history],
        result: {
          actionRequestId: card.actionRequestId,
          kind: card.kind,
          ok: done.ok,
          error: done.ok ? null : done.message,
        },
      }),
    );
    return this.handleDraft(followUp, `${card.actionRequestId}-result`, result);
  }
}

/** How a card is named in a system note, e.g. "refund of $40.00 for order #1042". */
function label(card: ConfirmationCard): string {
  const d = card.details as Record<string, unknown>;
  const amount =
    typeof d.amountCents === "number" ? ` of $${(d.amountCents / 100).toFixed(2)}` : "";
  const order = typeof d.orderId === "string" ? ` for order ${d.orderId}` : "";
  return `${card.kind.replaceAll("_", " ")}${amount}${order}`;
}

export interface AuditOptions {
  ports: Ports;
  model: ModelClient | null;
  workspaceId: string;
  conversationId: string;
  scope: string;
  auditId: string;
  now: string;
  settings?: Partial<ReviewSettings>;
}

/**
 * The Conversation Auditor: review a past conversation after the fact. Every bot message is reviewed in audit mode,
 * with the conversation's subject record carried forward from the messages before it. Nothing is sent or corrected.
 */
export async function auditTranscript(
  transcript: readonly ChatMessage[],
  o: AuditOptions,
): Promise<ReviewResult[]> {
  const results: ReviewResult[] = [];
  let subject: string | null = null;
  for (const [i, message] of transcript.entries()) {
    const id = extractEntities(message.text, o.now.slice(0, 10)).recordIds[0];
    if (message.author === "CUSTOMER" && id !== undefined) subject = id;
    if (message.author !== "BOT") continue;
    results.push(
      await reviewDraft(
        {
          mode: "audit",
          workspaceId: o.workspaceId,
          conversationId: o.conversationId,
          scope: o.scope,
          reviewId: `${o.auditId}-m${i}`,
          attempt: 1,
          draft: message.text,
          subjectRecordId: subject,
          simulated: false,
          now: o.now,
        },
        { ports: o.ports, model: o.model, ...(o.settings ? { settings: o.settings } : {}) },
      ),
    );
  }
  return results;
}

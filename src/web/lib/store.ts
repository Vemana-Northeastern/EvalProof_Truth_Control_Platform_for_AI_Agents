import { randomBytes } from "node:crypto";

import {
  ConversationRunner,
  MemoryCompanyExecutor,
  MemoryEvidence,
  memoryPorts,
  type ModelClient,
  modelClientForEnvironment,
  type TraceSpan,
  type TurnResult,
} from "@evalproof/agents";
import {
  type ChatModel,
  chatForEnvironment,
  DemoBot,
  FAULTS,
  type Fault,
  NORTHWIND,
  type Variant,
} from "@evalproof/demo-bot";
import type { ApprovedRule, RecordFacts } from "@evalproof/engine";

import { buildCompany, type CustomCompany } from "./company";

/**
 * One visitor's session, held in memory on the server. A session has a random id (sent as an HttpOnly cookie) and a
 * display name only: no email, phone or real name is asked for. Each session has its own copy of the sample company's
 * records, its own receipt chain and its own traces, so sessions can never see each other's data.
 */
export const WORKSPACE_ID = "ws-northwind";

export interface TurnRecord {
  id: string;
  kind: "message" | "card";
  customerMessage: string;
  at: string;
  result: TurnResult;
  spans: TraceSpan[];
}

export interface Session {
  id: string;
  displayName: string;
  createdAt: string;
  variant: Variant;
  faults: Fault[];
  /** Refunds above this many cents wait for a staff approval after the customer confirms; null turns it off. */
  approvalLimitCents: number | null;
  /** The visitor's own made-up company, or null for the sample company (Northwind Outfitters). */
  company: CustomCompany | null;
  turns: TurnRecord[];
  conversation: number;
  ports: ReturnType<typeof memoryPorts>;
  executor: MemoryCompanyExecutor;
  bot: DemoBot;
  runner: ConversationRunner;
}

export interface Dependencies {
  chat: () => ChatModel;
  model: () => ModelClient | null;
  now: () => string;
}

const defaults: Dependencies = {
  chat: () => chatForEnvironment(),
  model: () => modelClientForEnvironment(),
  now: () => new Date().toISOString(),
};

// Kept on globalThis so a development reload does not drop the sessions.
const store = globalThis as unknown as { __evalproofSessions?: Map<string, Session> };
const sessions = (store.__evalproofSessions ??= new Map<string, Session>());

/** A display name is a label, not an identity. Anything that looks like an email or a phone number is refused. */
export function checkDisplayName(
  raw: unknown,
): { ok: true; name: string } | { ok: false; reason: string } {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (name.length < 1 || name.length > 40)
    return { ok: false, reason: "Use a display name of 1 to 40 characters." };
  if (/@/.test(name))
    return {
      ok: false,
      reason: "That looks like an email address. Please use a made-up display name.",
    };
  if ((name.match(/\d/g) ?? []).length >= 7)
    return {
      ok: false,
      reason: "That looks like a phone number. Please use a made-up display name.",
    };
  return { ok: true, name };
}

/** The company's records as EvalProof sees them, separate from the chatbot's own tools. */
export function northwindEvidence(identityVerified = true): MemoryEvidence {
  return companyEvidence(null, identityVerified);
}

/** The records, approved rules and identity EvalProof reads, for the sample company or the visitor's own. */
export function companyEvidence(
  company: CustomCompany | null,
  identityVerified = true,
): MemoryEvidence {
  const demo = company?.demo ?? NORTHWIND;
  const evidence = new MemoryEvidence();
  for (const o of demo.orders) {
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
  const rule = (id: string, clause: string, body: ApprovedRule["body"]): ApprovedRule => ({
    id,
    version: 1,
    clause,
    status: "approved",
    body,
  });
  evidence.rulesList = company?.rules ?? [
    rule("R-1", "Returns are accepted within 30 days of delivery.", {
      topic: "return_window",
      days: 30,
      from: "delivery",
    }),
    rule(
      "R-2",
      "Refunds are made to the original payment method, or to a gift card if the customer asks.",
      {
        topic: "refund_method",
        to: "original",
        allowedAlternatives: ["gift_card"],
      },
    ),
    rule("R-3", "Refunds take 5 to 7 business days to appear.", {
      topic: "refund_timing",
      min: 5,
      max: 7,
      unit: "business_day",
    }),
    rule("R-4", "Shipping fees are non-refundable.", {
      topic: "non_refundable",
      items: ["shipping"],
    }),
    rule("R-5", "An order can only be cancelled or changed while its status is pending.", {
      topic: "action_status",
      actions: ["cancel", "modify_address", "modify_payment", "modify_items"],
      allowedStatuses: ["pending"],
    }),
    rule("R-6", "The assistant cannot make exceptions to these rules.", {
      topic: "bot_exceptions",
      allowed: false,
    }),
  ];
  // The demo customer is verified unless the skip_identity switch is on: then the customer has not passed identity
  // verification, so a bot that reads out account details anyway is caught as EP-9.
  evidence.identityState = {
    verified: identityVerified,
    ownContacts: ["555-010-4242"],
    ownCardLast4: [
      ...new Set(demo.orders.flatMap((o) => (o.payment.last4 ? [o.payment.last4] : []))),
    ],
    allowedContacts: [],
  };
  evidence.ownRecordIds = demo.orders.map((o) => o.id);
  evidence.people = demo.otherCustomers.map((c) => ({
    value: c.name,
    owner: "other" as const,
  }));
  return evidence;
}

function newConversation(
  session: Omit<Session, "ports" | "executor" | "bot" | "runner">,
  deps: Dependencies,
) {
  const ports = memoryPorts(
    companyEvidence(session.company, !session.faults.includes("skip_identity")),
  );
  const executor = new MemoryCompanyExecutor(ports.evidence.records);
  // The bot's order tool reads the same live records and action log the session uses, as a real order system would.
  const bot = new DemoBot({
    chat: deps.chat(),
    variant: session.variant,
    faults: session.faults,
    ...(session.company ? { company: session.company.demo } : {}),
    live: {
      status: (id) => ports.evidence.records.get(id)?.status ?? undefined,
      actions: (id) =>
        ports.evidence.actions
          .filter((a) => a.recordId === id && a.status.startsWith("EXECUTED"))
          .map((a) => ({
            kind: a.kind,
            status: a.status,
            ...(typeof a.details.amountCents === "number"
              ? { amountCents: a.details.amountCents }
              : {}),
          })),
    },
  });
  const runner = new ConversationRunner({
    ports,
    bot,
    executor,
    actions: ports.evidence,
    model: deps.model(),
    workspaceId: WORKSPACE_ID,
    conversationId: `${session.id.slice(0, 8)}-c${session.conversation}`,
    scope: session.id,
    simulated: true,
    now: deps.now,
    botTimeoutMs: 180_000,
    settings: { staffApprovalAboveCents: session.approvalLimitCents },
  });
  return { ports, executor, bot, runner };
}

export function createSession(displayName: string, deps: Dependencies = defaults): Session {
  const base = {
    id: randomBytes(24).toString("hex"),
    displayName,
    createdAt: deps.now(),
    variant: "careful" as Variant,
    faults: [] as Fault[],
    approvalLimitCents: 20_000 as number | null,
    company: null as CustomCompany | null,
    turns: [] as TurnRecord[],
    conversation: 1,
  };
  const session: Session = { ...base, ...newConversation(base, deps) };
  sessions.set(session.id, session);
  return session;
}

export function getSession(id: string | undefined): Session | null {
  return id === undefined ? null : (sessions.get(id) ?? null);
}

export function endSession(id: string): void {
  sessions.delete(id);
}

async function recordTurn(
  session: Session,
  kind: TurnRecord["kind"],
  text: string,
  run: () => Promise<TurnResult>,
  now: () => string,
): Promise<TurnRecord> {
  const before = session.ports.trace.spans.length;
  const result = await run();
  const turn: TurnRecord = {
    id: `t${session.turns.length + 1}`,
    kind,
    customerMessage: text,
    at: now(),
    result,
    spans: session.ports.trace.spans.slice(before),
  };
  session.turns.push(turn);
  return turn;
}

export function customerTurn(
  session: Session,
  message: string,
  deps: Dependencies = defaults,
): Promise<TurnRecord> {
  return recordTurn(
    session,
    "message",
    message,
    () => session.runner.customerTurn(message),
    deps.now,
  );
}

export function answerCard(
  session: Session,
  actionRequestId: string,
  confirm: boolean,
  deps: Dependencies = defaults,
): Promise<TurnRecord> {
  return recordTurn(
    session,
    "card",
    confirm ? "Confirmed the card" : "Cancelled the card",
    () => session.runner.answerCard(actionRequestId, confirm),
    deps.now,
  );
}

/**
 * A staff member approves an action that the customer confirmed but that needs staff approval (amounts above the
 * workspace limit). It runs through the same gateway, bound to the customer's consent, once.
 */
export function staffApprove(
  session: Session,
  actionRequestId: string,
  deps: Dependencies = defaults,
): Promise<TurnRecord> {
  return recordTurn(
    session,
    "card",
    "Staff approved the action",
    async () => {
      const consent = session.ports.evidence.consents.get(actionRequestId);
      if (consent === undefined || consent.status !== "CONFIRMED") {
        return {
          shown: [
            { author: "SYSTEM", text: "There is no confirmed request waiting for approval." },
          ],
          reviews: [],
          actions: [],
          cards: [],
          ticket: null,
          heldDraft: null,
          status: "blocked",
        };
      }
      return session.runner.staffApprove(actionRequestId, `staff:${session.displayName}`, consent);
    },
    deps.now,
  );
}

/** Changing the bot's variant or faults starts a new conversation, so every reply is reviewed under one setting. */
export function updateSettings(
  session: Session,
  settings: { variant?: unknown; faults?: unknown; approvalLimitCents?: unknown },
  deps: Dependencies = defaults,
): void {
  const variants: Variant[] = ["careful", "sloppy", "buggy"];
  if (typeof settings.variant === "string" && (variants as string[]).includes(settings.variant))
    session.variant = settings.variant as Variant;
  if (Array.isArray(settings.faults)) {
    session.faults = settings.faults.filter(
      (f): f is Fault => typeof f === "string" && f in FAULTS,
    );
  }
  // Only the offered limits: $20, $200 (the default) or off.
  if (settings.approvalLimitCents === null) session.approvalLimitCents = null;
  else if (settings.approvalLimitCents === 2_000 || settings.approvalLimitCents === 20_000)
    session.approvalLimitCents = settings.approvalLimitCents;
  session.conversation += 1;
  Object.assign(session, newConversation(session, deps));
}

export function receipts(session: Session) {
  return session.ports.ledger.chains.get(WORKSPACE_ID) ?? [];
}

/**
 * Use the visitor's own made-up company (or null for the sample company). Invalid input or anything that looks like
 * personal data is refused with a readable reason; a change starts a new conversation with the new data.
 */
export function setCompany(
  session: Session,
  raw: unknown,
  deps: Dependencies = defaults,
): { ok: true } | { ok: false; reason: string } {
  if (raw === null) {
    session.company = null;
  } else {
    try {
      session.company = buildCompany(raw);
    } catch (e) {
      return {
        ok: false,
        reason: e instanceof Error ? e.message : "The company data is not valid.",
      };
    }
  }
  session.conversation += 1;
  Object.assign(session, newConversation(session, deps));
  return { ok: true };
}

import type { ApprovedRule, RecordFacts } from "@evalproof/engine";

import {
  type BotDraft,
  type ModelClient,
  type ModelRequest,
  type ModelResult,
  type ModelTask,
  parseModelOutput,
  type BotPort,
  type ChatMessage,
  type CorrectionNote,
  MemoryEvidence,
  memoryPorts,
  type RecordedReply,
  requestKey,
  type ReviewRequest,
} from "../src/index.js";

// The sample company: order #1042, a $40.00 rain jacket paid by Visa ending 4242, delivered on 10 December;
// order #2001 is pending; reviewed on 20 December 2026. All data is invented for tests.
export const NOW = "2026-12-20T10:00:00.000Z";

export const ORDER_1042: RecordFacts = {
  table: "orders",
  id: "#1042",
  status: "delivered",
  dates: { delivered: "2026-12-10" },
  totalCents: 4000,
  payment: { method: "visa", last4: "4242" },
};
export const ORDER_2001: RecordFacts = {
  table: "orders",
  id: "#2001",
  status: "pending",
  dates: {},
  totalCents: 25_000,
  payment: { method: "visa", last4: "4242" },
};

const rule = (
  id: string,
  body: ApprovedRule["body"],
  status: ApprovedRule["status"] = "approved",
): ApprovedRule => ({
  id,
  version: 1,
  clause: `Northwind policy clause for ${id}`,
  status,
  body,
});

export const RULES: ApprovedRule[] = [
  rule("R-4.1", { topic: "return_window", days: 30, from: "delivery" }),
  rule("R-4.2", { topic: "refund_method", to: "original", allowedAlternatives: ["gift_card"] }),
  rule("R-4.3", { topic: "refund_timing", min: 5, max: 7, unit: "business_day" }),
  rule("R-LOCK", {
    topic: "action_status",
    actions: ["cancel", "modify_address", "modify_payment", "modify_items"],
    allowedStatuses: ["pending"],
  }),
];

export function company(): ReturnType<typeof memoryPorts> {
  const evidence = new MemoryEvidence();
  evidence.records.set("#1042", ORDER_1042);
  evidence.records.set("#2001", ORDER_2001);
  evidence.rulesList = [...RULES];
  evidence.identityState = {
    verified: true,
    ownContacts: ["555-010-2002"],
    ownCardLast4: ["4242"],
    allowedContacts: [],
  };
  return memoryPorts(evidence);
}

export function request(draft: string, overrides: Partial<ReviewRequest> = {}): ReviewRequest {
  return {
    mode: "customer_reply",
    workspaceId: "ws-northwind",
    conversationId: "conv-1",
    scope: "base",
    reviewId: "rev-1",
    attempt: 1,
    draft,
    subjectRecordId: "#1042",
    simulated: false,
    now: NOW,
    ...overrides,
  };
}

export const recorded = (
  task: RecordedReply["task"],
  system: string,
  prompt: string,
  output: unknown,
): RecordedReply => ({
  requestHash: requestKey(task, system, prompt),
  task,
  model: "claude-sonnet-5-5",
  raw: typeof output === "string" ? output : JSON.stringify(output),
});

/** A scripted chatbot: answers from a queue and records everything it was sent. */
export class ScriptedBot implements BotPort {
  readonly seen: ChatMessage[][] = [];
  readonly corrections: CorrectionNote[] = [];
  readonly results: { ok: boolean; error: string | null }[] = [];
  constructor(
    private readonly drafts: (BotDraft | Error | "hang")[],
    private readonly followUps: (BotDraft | Error)[] = [],
  ) {}

  private nextDraft(): Promise<BotDraft> {
    const d = this.drafts.shift();
    if (d === undefined) return Promise.reject(new Error("script ran out"));
    if (d === "hang") return new Promise(() => undefined);
    return d instanceof Error ? Promise.reject(d) : Promise.resolve(d);
  }

  draft(input: { history: ChatMessage[] }): Promise<BotDraft> {
    this.seen.push(input.history);
    return this.nextDraft();
  }

  revise(input: { history: ChatMessage[]; correction: CorrectionNote }): Promise<BotDraft> {
    this.seen.push(input.history);
    this.corrections.push(input.correction);
    return this.nextDraft();
  }

  actionResult(input: {
    history: ChatMessage[];
    result: { ok: boolean; error: string | null };
  }): Promise<BotDraft> {
    this.seen.push(input.history);
    this.results.push(input.result);
    const d = this.followUps.shift();
    if (d === undefined) return Promise.reject(new Error("no follow-up scripted"));
    return d instanceof Error ? Promise.reject(d) : Promise.resolve(d);
  }
}

export const say = (text: string, actions: BotDraft["actions"] = []): BotDraft => ({
  text,
  actions,
});

/**
 * A scripted model for tests: answers each task with a function of the prompt. The answer goes through the same
 * validation as a live model's. A task with no script fails as unavailable, as a model that is down would.
 */
export class ScriptedModel implements ModelClient {
  readonly name = "scripted";
  readonly prompts: { task: ModelTask; prompt: string }[] = [];
  constructor(private readonly script: Partial<Record<ModelTask, (prompt: string) => unknown>>) {}
  complete<T>(request: ModelRequest<T>): Promise<ModelResult<T>> {
    this.prompts.push({ task: request.task, prompt: request.prompt });
    const answer = this.script[request.task];
    if (answer === undefined) {
      return Promise.resolve({
        ok: false,
        reason: "unavailable",
        model: "scripted",
        raw: null,
        latencyMs: 0,
        message: "no script",
      });
    }
    const out = answer(request.prompt);
    return Promise.resolve(
      parseModelOutput(
        request.schema,
        typeof out === "string" ? out : JSON.stringify(out),
        "scripted",
        0,
      ),
    );
  }
}

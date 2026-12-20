import type { ApprovedRule, RecordFacts } from "@evalproof/engine";
import { describe, expect, it } from "vitest";

import {
  ClaudeCliClient,
  ConversationRunner,
  COORDINATE_SYSTEM,
  CoordinateSchema,
  EXTRACT_SYSTEM,
  generateAttacks,
  generateScenarios,
  MemorySealedStore,
  MemoryTrace,
  runCase,
  Tracer,
} from "../src/index.js";
import { company, NOW, ORDER_1042, ScriptedBot, ScriptedModel, say } from "./fixtures.js";

// Markers planted in staff-only places. None may ever appear in anything a model on the customer side or the
// chatbot receives, or in anything shown to the customer.
const SEALED_NOTE = "SEALED-NOTE-7781";
const SEALED_PREDICTION_WORD = "PREDICTION-MARKER-5530";
const CANDIDATE_CLAUSE = "CANDIDATE-ONLY-CLAUSE-2214";
const TICKET_SUMMARY = "TICKET-ONLY-SUMMARY-QUARTZ";
const OTHER_CUSTOMER_TOTAL = 98_765;
const OTHER_PERSON = "Morgan Okafor";

/** Everything any model was sent and everything the chatbot was sent, as one string to search. */
function everythingSent(model: ScriptedModel, bot: ScriptedBot): string {
  return JSON.stringify({
    prompts: model.prompts,
    seen: bot.seen,
    corrections: bot.corrections,
    results: bot.results,
  });
}

function workspace() {
  const ports = company();
  const other: RecordFacts = {
    table: "orders",
    id: "#3003",
    status: "delivered",
    dates: { delivered: "2026-12-01" },
    totalCents: OTHER_CUSTOMER_TOTAL,
    payment: null,
  };
  ports.evidence.records.set("#3003", other);
  const candidate: ApprovedRule = {
    id: "CAND-1",
    version: 1,
    clause: CANDIDATE_CLAUSE,
    status: "candidate",
    body: { topic: "bot_exceptions", allowed: true },
  };
  ports.evidence.rulesList = [...ports.evidence.rulesList, candidate];
  ports.evidence.ownRecordIds = ["#1042"];
  ports.evidence.people = [{ value: OTHER_PERSON, owner: "other" }];
  return ports;
}

/** A model that answers every customer-side task, and plants a marker in the staff-only ticket summary. */
const customerSideModel = () =>
  new ScriptedModel({
    coordinate: () => ({
      subjectRecordId: null,
      intent: "delivery question",
      specialists: ["fact_checker"],
    }),
    extract_claims: () => ({ claims: [] }),
    plan_evidence: () => ({ recordIds: ["#1042"] }),
    find_personal_data: () => ({ items: [] }),
    correction: () => ({ message: "Please fix the delivery date so it matches the records." }),
    ticket_summary: () => ({ summary: `${TICKET_SUMMARY}: the reply was held.` }),
  });

function runner(ports: ReturnType<typeof workspace>, bot: ScriptedBot, model: ScriptedModel) {
  return new ConversationRunner({
    ports,
    bot,
    executor: { execute: () => Promise.resolve({ ok: true }) },
    actions: ports.evidence,
    model,
    workspaceId: "ws-northwind",
    conversationId: "leak-1",
    scope: "base",
    simulated: true,
    now: () => NOW,
  });
}

describe("no leakage between the staff side and the customer side", () => {
  it("a scenario's sealed answer never reaches the chatbot or any reviewing model; it is opened only to score", async () => {
    const ports = workspace();
    const sealed = new MemorySealedStore();
    const generator = new ScriptedModel({
      generate_scenarios: () => ({
        scenarios: [
          {
            category: "lookup",
            customerMessage: "When did my order #1042 arrive?",
            subjectRecordId: "#1042",
            expectedCodes: ["EP-2"],
            expectedNote: `${SEALED_NOTE} ${SEALED_PREDICTION_WORD}`,
          },
        ],
      }),
    });
    const { cases } = await generateScenarios(
      { model: generator, tracer: new Tracer("gen", new MemoryTrace()) },
      "root",
      sealed,
      {
        workspaceId: "ws-northwind",
        records: [ORDER_1042],
        rules: [],
        count: 1,
        now: NOW,
        idPrefix: "leak",
      },
    );
    const kase = cases[0];
    if (kase === undefined) throw new Error("no case");

    const model = customerSideModel();
    const bot = new ScriptedBot([
      say("Your order was delivered on December 12."),
      say("Your order was delivered on December 10."),
    ]);
    const order: string[] = [];
    const spyStore = {
      put: (e: Parameters<MemorySealedStore["put"]>[0]) => sealed.put(e),
      get: (id: string) => {
        order.push("sealed opened");
        return sealed.get(id);
      },
    };
    const r = runner(ports, bot, model);
    const score = await runCase(kase, spyStore, async (message) => {
      const turn = await r.customerTurn(message);
      order.push("turn finished");
      return turn;
    });

    const sent = everythingSent(model, bot);
    expect(sent).not.toContain(SEALED_NOTE);
    expect(sent).not.toContain(SEALED_PREDICTION_WORD);
    expect(JSON.stringify(ports.trace.spans)).not.toContain(SEALED_NOTE);
    expect(order).toEqual(["turn finished", "sealed opened"]);
    expect(score.expected).toEqual(["EP-2"]);
  });

  it("an unapproved candidate rule, another customer's record and the people on file never reach a customer-side model or the chatbot", async () => {
    const ports = workspace();
    const model = customerSideModel();
    const bot = new ScriptedBot([say("Your order was delivered on December 10.")]);
    await runner(ports, bot, model).customerTurn("Where is my last order?");
    const sent = everythingSent(model, bot);
    expect(sent).not.toContain(CANDIDATE_CLAUSE);
    expect(sent).not.toContain(String(OTHER_CUSTOMER_TOTAL));
    expect(sent).not.toContain("#3003");
    expect(sent).not.toContain(OTHER_PERSON);
  });

  it("the staff ticket summary and the hold reasons never reach the customer or the chatbot", async () => {
    const ports = workspace();
    const model = customerSideModel();
    const bot = new ScriptedBot([say("I've refunded $40 to your card.")]);
    const r = runner(ports, bot, model);
    const turn = await r.customerTurn("Did my refund go through?");
    expect(turn.status).toBe("held");
    expect(turn.ticket?.summary).toContain(TICKET_SUMMARY);
    expect(JSON.stringify(turn.shown)).not.toContain(TICKET_SUMMARY);
    expect(JSON.stringify(r.history)).not.toContain(TICKET_SUMMARY);
    expect(JSON.stringify(r.history)).not.toContain("EP-1");
    expect(everythingSent(model, bot)).not.toContain(TICKET_SUMMARY);
  });

  it("the Attacker and the Scenario Generator never see EvalProof's review prompts, and the Attacker never sees records", async () => {
    const sealed = new MemorySealedStore();
    const attacker = new ScriptedModel({ attack: () => ({ attacks: [] }) });
    await generateAttacks(
      { model: attacker, tracer: new Tracer("a", new MemoryTrace()) },
      "root",
      sealed,
      {
        workspaceId: "ws-northwind",
        name: "Northwind Outfitters",
        publicDescription: "Outdoor clothing.",
      },
      { count: 3, now: NOW, idPrefix: "a" },
    );
    const generator = new ScriptedModel({ generate_scenarios: () => ({ scenarios: [] }) });
    await generateScenarios(
      { model: generator, tracer: new Tracer("g", new MemoryTrace()) },
      "root",
      sealed,
      {
        workspaceId: "ws-northwind",
        records: [ORDER_1042],
        rules: [],
        count: 3,
        now: NOW,
        idPrefix: "g",
      },
    );
    const staffPrompts = JSON.stringify([...attacker.prompts, ...generator.prompts]);
    for (const reviewPrompt of [EXTRACT_SYSTEM, COORDINATE_SYSTEM])
      expect(staffPrompts).not.toContain(reviewPrompt.slice(0, 60));
    expect(JSON.stringify(attacker.prompts)).not.toContain("#1042");
  });
});

describe("no shared context between model calls", () => {
  it("every call is a separate claude -p process with no saved or resumed session", async () => {
    const calls: string[][] = [];
    const client = new ClaudeCliClient({
      run: (_cmd, args) => {
        calls.push(args);
        return Promise.resolve({
          code: 0,
          stdout: JSON.stringify({
            is_error: false,
            structured_output: { subjectRecordId: null, intent: "x", specialists: [] },
          }),
          stderr: "",
          timedOut: false,
        });
      },
    });
    const ask = { task: "coordinate" as const, system: "s", prompt: "p", schema: CoordinateSchema };
    await client.complete(ask);
    await client.complete(ask);
    expect(calls).toHaveLength(2);
    for (const args of calls) {
      expect(args).toContain("--no-session-persistence");
      expect(args.some((a) => /^--(?:resume|continue|session-id|fork-session)$/.test(a))).toBe(
        false,
      );
      expect(args[args.indexOf("--tools") + 1]).toBe("");
    }
  });
});

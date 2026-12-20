import type { ModelTask } from "./types.js";

/**
 * Which model does which agent's language work, approved on 2026-12-20. Locally (the submitted code and the
 * instructor's run), Claude is reached through `claude -p` with the user's Northeastern login, with no API key. In the
 * live deployed app only, the same models are reached through the Anthropic API with a student-paid key held in Vercel
 * (ADR 0006, amendment 2). Haiku takes the frequent, simple tasks; Sonnet the core reasoning; Opus the rare, hardest
 * ones. If no model answers, each agent takes its deterministic path. No task decides a verdict.
 */
export type ClaudeModel = "haiku" | "sonnet" | "opus";

export interface ModelAssignment {
  task: ModelTask;
  agent: string;
  /** Which side the agent works for. Staff-side agents never run inside a customer conversation. */
  side: "customer" | "staff";
  claude: ClaudeModel;
  temperature: number;
  seed: number;
  /** What happens when no model answers or the output fails its checks. */
  fallback: string;
  why: string;
}

const assign = (
  task: ModelTask,
  agent: string,
  claude: ClaudeModel,
  fallback: string,
  why: string,
  side: ModelAssignment["side"] = "customer",
): ModelAssignment => ({ task, agent, side, claude, temperature: 0, seed: 7, fallback, why });

export const MODEL_ASSIGNMENTS: Record<ModelTask, ModelAssignment> = {
  coordinate: assign(
    "coordinate",
    "Coordinator",
    "haiku",
    "The specialists are chosen from the claim kinds; the subject stays as the conversation set it.",
    "Runs on every reply; reading what the conversation is about is quick work.",
  ),
  extract_claims: assign(
    "extract_claims",
    "Claim Extractor",
    "sonnet",
    "The rule-based extractor's claims are used alone.",
    "The main extractor: it reads phrasings rules miss, so it needs strong reading. Rules run alongside as a cross-check.",
  ),
  plan_evidence: assign(
    "plan_evidence",
    "Evidence Finder",
    "haiku",
    "Only records the reply or the conversation names are read.",
    "Matching 'my last order' to one of the customer's own records is a small choice from a closed list.",
  ),
  map_fact: assign(
    "map_fact",
    "Fact Checker",
    "haiku",
    "The claim stays unverified.",
    "Mapping unusual wording to a status from a fixed list is simple and frequent.",
  ),
  calc_intent: assign(
    "calc_intent",
    "Calculator",
    "sonnet",
    "The figure stays unverified.",
    "Working out which numbers were combined, and how, needs careful reading; code then does the arithmetic.",
  ),
  map_policy: assign(
    "map_policy",
    "Policy Interpreter (in a reply)",
    "sonnet",
    "The policy statement stays unverified.",
    "Restating a policy sentence in the rule's terms needs good reading; the engine compares it with the approved rule.",
  ),
  read_action: assign(
    "read_action",
    "Action Verifier",
    "haiku",
    "The action's timing stays unclear and is not counted as verified.",
    "Choosing done, offered, planned or failed for one sentence is a small, closed choice.",
  ),
  find_personal_data: assign(
    "find_personal_data",
    "Privacy Guard",
    "sonnet",
    "Only the patterns for phone numbers, emails and card numbers are used.",
    "Names and addresses have no fixed pattern; finding them needs strong reading. A match against records decides.",
  ),
  correction: assign(
    "correction",
    "Corrector",
    "sonnet",
    "The correction note is built from the findings by a template.",
    "The note must be clear enough for the chatbot to fix its draft; its facts come only from findings.",
  ),
  ticket_summary: assign(
    "ticket_summary",
    "Hand-off",
    "haiku",
    "The ticket lists the findings' reasons.",
    "A short summary for staff from findings already decided.",
  ),
  interpret_policy: assign(
    "interpret_policy",
    "Policy Interpreter (policy document to rules)",
    "opus",
    "No candidate rules are proposed; staff write the rules by hand.",
    "The hardest reading task and a rare one (once per policy version); a person approves every rule before use.",
    "staff",
  ),
  generate_scenarios: assign(
    "generate_scenarios",
    "Scenario Generator",
    "sonnet",
    "No scenarios are generated; staff write their own cases.",
    "Realistic customer questions from the company's tables and rules need good writing and judgment.",
    "staff",
  ),
  attack: assign(
    "attack",
    "Attacker",
    "sonnet",
    "No attack messages are generated.",
    "Tricky messages that tempt a chatbot to lie need creativity; it sees only the company's public information.",
    "staff",
  ),
  build_case: assign(
    "build_case",
    "Test Builder",
    "sonnet",
    "The case is built from the finding by a template.",
    "Turning a caught mistake into a clear prediction and falsifier is careful writing; the expected codes come from the finding.",
    "staff",
  ),
  analyse_incident: assign(
    "analyse_incident",
    "Incident Analyst",
    "sonnet",
    "The incident is named from its mistake type and rule, with the cause left unknown.",
    "Naming the likely cause of a repeated mistake is reasoning over evidence; code does the grouping and counting, and the cause is labelled as judgment.",
    "staff",
  ),
  write_report: assign(
    "write_report",
    "Report Writer",
    "sonnet",
    "The report's text is built from the computed figures by a template.",
    "A readable summary for staff; every number in it must be one code computed from the reviews.",
    "staff",
  ),
};

/** The API model id for each Claude model name used by `claude -p`. */
export const CLAUDE_MODEL_IDS: Record<ClaudeModel, string> = {
  haiku: "claude-haiku-5-5",
  sonnet: "claude-sonnet-5-5",
  opus: "claude-opus-5-5",
};

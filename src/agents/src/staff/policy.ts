import { type ApprovedRule, type RuleBody, RuleBodySchema } from "@evalproof/engine";
import type { Receipt } from "@evalproof/ledger";

import type { ModelCallRecord } from "../models/types.js";
import { ask, type ModelDeps } from "../nodes/model-steps.js";
import { inSpan } from "./insights.js";
import type { LedgerPort } from "../ports.js";
import { INTERPRET_SYSTEM, InterpretSchema } from "./prompts.js";
import type { ApprovalDecision, ApprovalResult, CandidateRule, PolicyClause } from "./types.js";

/** Split a policy document into clauses: paragraphs separated by blank lines, or numbered and bulleted lines. */
export function splitClauses(document: string): PolicyClause[] {
  const blocks = document
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n|\n(?=\s*(?:\d+[.)]|[-*•])\s)/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0 && !/^#+\s/.test(b));
  return blocks.map((text, index) => ({ index, text }));
}

const mentions = (quote: string, word: string): boolean =>
  quote.toLowerCase().includes(word.toLowerCase().replace(/_/g, " "));
const hasNumber = (quote: string, n: number): boolean =>
  new RegExp(`(?<![\\d.])${n}(?![\\d.])`).test(quote);

/**
 * Whether a proposed rule rests on its quote: every number in the rule appears in the quote, and every named item,
 * method or status is mentioned. A rule that adds anything the clause does not say is refused.
 */
export function ruleRestsOnQuote(body: RuleBody, quote: string): boolean {
  switch (body.topic) {
    case "return_window":
      return hasNumber(quote, body.days) && mentions(quote, body.from);
    case "refund_timing":
      return (
        hasNumber(quote, body.min) &&
        hasNumber(quote, body.max) &&
        (body.unit === "day" || mentions(quote, "business"))
      );
    case "refund_method":
      return (
        mentions(quote, "original") && body.allowedAlternatives.every((a) => mentions(quote, a))
      );
    case "non_refundable":
      return body.items.length > 0 && body.items.every((i) => mentions(quote, i));
    case "bot_exceptions":
      return mentions(quote, "exception");
    case "action_status":
      return body.allowedStatuses.every((s) => mentions(quote, s));
  }
}

/**
 * A rule in the engine's own terms. A model writes items and methods as a customer would ("gift card", "shipping
 * fees"); the engine compares fixed names ("gift_card", "shipping"). Found by reading the first real Opus output.
 */
export function canonicalBody(body: RuleBody): RuleBody {
  const name = (v: string) =>
    v
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  if (body.topic === "refund_method")
    return { ...body, allowedAlternatives: [...new Set(body.allowedAlternatives.map(name))] };
  if (body.topic === "non_refundable") {
    return {
      ...body,
      items: [
        ...new Set(
          body.items.map((i) => (/shipping|delivery fee|postage/i.test(i) ? "shipping" : name(i))),
        ),
      ],
    };
  }
  return body;
}

export interface Interpretation {
  clauses: PolicyClause[];
  candidates: CandidateRule[];
  refused: { clauseIndex: number; reason: string }[];
  call: ModelCallRecord | null;
}

/**
 * The Policy Interpreter (Opus). It proposes candidate rules from a policy document. Each candidate must quote its
 * clause exactly and rest on that quote. Candidates have no effect: the engine uses only approved rules.
 */
async function interpretPolicyInner(
  deps: ModelDeps,
  parentSpanId: string,
  document: { id: string; version: number; text: string },
): Promise<Interpretation> {
  const clauses = splitClauses(document.text);
  const prompt = JSON.stringify({ clauses });
  const asked = await ask(
    deps,
    parentSpanId,
    "interpret_policy",
    INTERPRET_SYSTEM,
    prompt,
    InterpretSchema,
  );
  const candidates: CandidateRule[] = [];
  const refused: Interpretation["refused"] = [];
  for (const c of asked.value?.candidates ?? []) {
    const clause = clauses.find((x) => x.index === c.clauseIndex);
    const quote = c.quote.trim();
    if (clause === undefined || !clause.text.includes(quote)) {
      refused.push({
        clauseIndex: c.clauseIndex,
        reason: "the quote is not the clause's exact words",
      });
      continue;
    }
    if (!ruleRestsOnQuote(c.body, quote)) {
      refused.push({
        clauseIndex: c.clauseIndex,
        reason: `the ${c.body.topic} rule states something the quote does not`,
      });
      continue;
    }
    candidates.push({
      id: `${document.id}-v${document.version}-c${candidates.length + 1}`,
      documentId: document.id,
      documentVersion: document.version,
      clauseIndex: c.clauseIndex,
      quote,
      body: canonicalBody(c.body),
      status: "candidate",
      proposedBy: asked.call?.model ?? "model",
    });
  }
  return { clauses, candidates, refused, call: asked.call };
}

const overlaps = (a: RuleBody, b: RuleBody): boolean =>
  a.topic === b.topic &&
  (a.topic !== "action_status" ||
    (b.topic === "action_status" && a.actions.some((x) => b.actions.includes(x))));

/**
 * A person approves a candidate, possibly after editing it. When an approved rule on the same topic already exists,
 * the approval must say which rule it supersedes; that rule is retired, so two rules never disagree silently.
 * The approval is written to the ledger when a ledger is given.
 */
export async function approveCandidate(
  rules: readonly ApprovedRule[],
  candidate: CandidateRule,
  decision: ApprovalDecision,
  ledger?: { port: LedgerPort; workspaceId: string },
): Promise<ApprovalResult & { receipt: Receipt | null }> {
  if (decision.candidateId !== candidate.id)
    throw new Error("the decision is for a different candidate");
  if (decision.by.trim().length === 0) throw new Error("an approval needs the approver's name");
  const body = canonicalBody(RuleBodySchema.parse(decision.edit ?? candidate.body));
  const edited = decision.edit !== undefined;
  if (!edited && !ruleRestsOnQuote(body, candidate.quote))
    throw new Error("the rule does not rest on its clause");
  const conflicting = rules.filter((r) => r.status === "approved" && overlaps(r.body, body));
  if (conflicting.length > 0 && conflicting.every((r) => r.id !== decision.supersedes)) {
    throw new Error(
      `approved rule ${conflicting.map((r) => r.id).join(", ")} already covers this; say which one it supersedes`,
    );
  }
  const retiredRule = conflicting.find((r) => r.id === decision.supersedes) ?? null;
  const approved: ApprovedRule = {
    id: candidate.id,
    version: 1,
    clause: candidate.quote,
    status: "approved",
    body,
  };
  const next = rules.map((r) =>
    retiredRule !== null && r.id === retiredRule.id ? { ...r, status: "retired" as const } : r,
  );
  let receipt: Receipt | null = null;
  if (ledger !== undefined) {
    receipt = await ledger.port.append(`rule:${candidate.id}:approved`, {
      workspaceId: ledger.workspaceId,
      kind: "rule_approval",
      subjectId: candidate.id,
      payload: JSON.parse(
        JSON.stringify({
          candidateId: candidate.id,
          by: decision.by,
          edited,
          body,
          supersedes: decision.supersedes ?? null,
        }),
      ),
      createdAt: decision.at,
    });
  }
  return {
    rules: [...next, approved],
    approved,
    retired: retiredRule ? { ...retiredRule, status: "retired" } : null,
    edited,
    receipt,
  };
}

/**
 * The Policy Interpreter (Opus), run in its own span. It proposes candidate rules from a policy document; each must
 * quote its clause exactly and rest on that quote. Candidates have no effect: the engine uses only approved rules.
 */
export function interpretPolicy(
  deps: ModelDeps,
  parentSpanId: string | null,
  document: { id: string; version: number; text: string },
): Promise<Interpretation> {
  return inSpan(
    deps,
    parentSpanId,
    "policy_interpreter",
    { documentId: document.id, version: document.version },
    (spanId) => interpretPolicyInner(deps, spanId, document),
  );
}

import type { ApprovedRule, EpCode, RuleBody } from "@evalproof/engine";

/**
 * Isolation between the customer side and the staff side.
 *
 * A test case has two halves. The public half is all the customer side ever sees: only its `customerMessage` is
 * sent to the chatbot, as a customer would type it. The sealed half (the expected mistake, the prediction and the
 * falsifier) lives in a separate store that no customer-side code is given. It is opened only after a review has
 * finished, to score that review. If the reviewer or the chatbot could read the expected answer, the tests would
 * measure nothing.
 */
export type CaseSource = "scenario_generator" | "attacker" | "test_builder" | "staff";

export interface PublicCase {
  id: string;
  workspaceId: string;
  source: CaseSource;
  /** Shown to staff only, for filtering. Never sent to the chatbot or the reviewer. */
  label: string;
  /** The only text the chatbot receives. */
  customerMessage: string;
  subjectRecordId: string | null;
  simulated: true;
  createdAt: string;
}

export interface SealedExpectation {
  caseId: string;
  /** The EP codes the review is expected to report. Empty means the reply is expected to pass. */
  expectedCodes: EpCode[];
  /** Popper: stated before the case is run. */
  prediction: string;
  /** What result would show the prediction wrong. */
  falsifier: string;
  note: string;
  createdAt: string;
}

/**
 * Where sealed halves are kept. Only staff-side code and the scorer receive this port; the review graph, the
 * conversation runner and the chatbot are never given it.
 */
export interface SealedStorePort {
  put(expectation: SealedExpectation): Promise<void>;
  get(caseId: string): Promise<SealedExpectation | null>;
}

export interface PolicyClause {
  index: number;
  text: string;
}

/** A rule a model proposed from a policy clause. It has no effect until a person approves it. */
export interface CandidateRule {
  id: string;
  documentId: string;
  documentVersion: number;
  clauseIndex: number;
  /** The exact words of the clause the rule comes from. */
  quote: string;
  body: RuleBody;
  status: "candidate";
  proposedBy: string;
}

export interface ApprovalDecision {
  candidateId: string;
  by: string;
  at: string;
  /** A corrected rule body, when the person edited the proposal before approving it. */
  edit?: RuleBody;
  /** The approved rule this one replaces, when the topic already has one. */
  supersedes?: string;
}

export interface ApprovalResult {
  rules: ApprovedRule[];
  approved: ApprovedRule;
  retired: ApprovedRule | null;
  edited: boolean;
}

import type {
  CheckReport,
  ClaimCheck,
  Evidence,
  Finding,
  Incomplete,
  Sentence,
} from "@evalproof/engine";
import type { Receipt } from "@evalproof/ledger";
import { Annotation } from "@langchain/langgraph";

import type { ModelCallRecord } from "./models/types.js";
import type {
  CorrectionNote,
  Coverage,
  Delivery,
  Outcome,
  ReviewedClaim,
  ParsedReviewRequest,
  ReviewSettings,
} from "./types.js";

const concat = <T>() =>
  Annotation<T[]>({ reducer: (a: T[], b: T[]) => a.concat(b), default: () => [] });

export interface StepError {
  node: string;
  message: string;
}

/** The specialists a claim can be routed to. Each owns some claim kinds; the engine does the checking. */
export const SPECIALISTS = [
  "fact_checker",
  "calculator",
  "policy_interpreter",
  "action_verifier",
  "privacy_guard",
] as const;
export type Specialist = (typeof SPECIALISTS)[number];

/**
 * The review state. Values written by one step are last-value fields; values the parallel specialists write at the
 * same time (`checks`) and values any step may add to (`holdReasons`, `modelCalls`, `errors`) are concatenated.
 */
export const ReviewState = Annotation.Root({
  request: Annotation<ParsedReviewRequest>(),
  settings: Annotation<ReviewSettings>(),
  /** Set by the coordinator when the draft cannot be reviewed at all (empty, too long): skip to the judge. */
  // OR, not last value: steps that run at the same time can each stop the review, and none can undo a stop.
  stop: Annotation<boolean>({ reducer: (a, b) => a || b, default: () => false }),
  sentences: Annotation<Sentence[]>({ reducer: (_a, b) => b, default: () => [] }),
  claims: Annotation<ReviewedClaim[]>({ reducer: (_a, b) => b, default: () => [] }),
  coverage: Annotation<Coverage>({
    reducer: (_a, b) => b,
    default: () => ({ sentences: 0, withClaims: 0, unchecked: [] }),
  }),
  evidence: Annotation<Evidence | null>({ reducer: (_a, b) => b, default: () => null }),
  routes: Annotation<Specialist[]>({ reducer: (_a, b) => b, default: () => [] }),
  checks: concat<ClaimCheck>(),
  /** Claims a specialist derived with a model (a restatement checked by the engine in its own right). */
  derivedClaims: concat<ReviewedClaim>(),
  /** The Coordinator's reading of what the customer wants, for traces and the extractor. */
  intent: Annotation<string | null>({ reducer: (_a, b) => b, default: () => null }),
  extractionDisagreements: Annotation<number>({ reducer: (_a, b) => b, default: () => 0 }),
  extraFindings: concat<Finding>(),
  extraIncomplete: concat<Incomplete>(),
  holdReasons: concat<string>(),
  modelCalls: concat<ModelCallRecord>(),
  errors: concat<StepError>(),
  report: Annotation<CheckReport | null>({ reducer: (_a, b) => b, default: () => null }),
  outcome: Annotation<Outcome>({ reducer: (_a, b) => b, default: () => "HOLD" }),
  correction: Annotation<CorrectionNote | null>({ reducer: (_a, b) => b, default: () => null }),
  receipt: Annotation<Receipt | null>({ reducer: (_a, b) => b, default: () => null }),
  delivery: Annotation<Delivery | null>({ reducer: (_a, b) => b, default: () => null }),
});
export type ReviewStateValue = typeof ReviewState.State;
export type ReviewStateUpdate = typeof ReviewState.Update;

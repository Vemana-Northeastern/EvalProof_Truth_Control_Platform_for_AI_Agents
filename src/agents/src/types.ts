import type { ActionDetails, CheckReport, Claim, ConsentRecord, Finding } from "@evalproof/engine";
import type { Receipt } from "@evalproof/ledger";
import { z } from "zod";

import type { ModelCallRecord } from "./models/types.js";

/**
 * Who the draft is from and what the review is for:
 * - `customer_reply`: a chatbot draft for a live customer; the reply is sent, corrected or held;
 * - `staff_reply`: a staff member's edited or taken-over reply; the review advises, and sending a reply with
 *   serious findings needs an explicit override, which the receipt records;
 * - `audit`: a past conversation reviewed after the fact (Conversation Auditor); nothing is sent or corrected;
 * - `case_run`: a staff case run against the bot (Case Builder); reviewed like a customer reply, never delivered.
 */
export const ReviewModeSchema = z.enum(["customer_reply", "staff_reply", "audit", "case_run"]);
export type ReviewMode = z.infer<typeof ReviewModeSchema>;

export const StaffOverrideSchema = z.object({
  by: z.string().min(1),
  reason: z.string().trim().min(10, "an override needs a reason of at least 10 characters"),
});
export type StaffOverride = z.infer<typeof StaffOverrideSchema>;

export const ReviewRequestSchema = z.object({
  mode: ReviewModeSchema,
  workspaceId: z.string().min(1),
  conversationId: z.string().min(1),
  /** "base" or a demo session id: which copy of the company's records this conversation reads. */
  scope: z.string().min(1),
  reviewId: z.string().min(1),
  /** 1 for the first draft; each FIX retry is the next attempt. */
  attempt: z.number().int().positive(),
  draft: z.string(),
  /** The customer's latest message, which the Coordinator and Evidence Finder read. Null when there is none. */
  customerMessage: z.string().nullable().default(null),
  /** The order or reservation the conversation is about, when known ("your order"). */
  subjectRecordId: z.string().min(1).nullable(),
  simulated: z.boolean(),
  /** The review time. Passed in, never read from a clock, so a review can be replayed (P11). */
  now: z.iso.datetime(),
  staffOverride: StaffOverrideSchema.optional(),
});
export type ReviewRequest = z.input<typeof ReviewRequestSchema>;
export type ParsedReviewRequest = z.output<typeof ReviewRequestSchema>;

export const ActionReviewRequestSchema = z.object({
  workspaceId: z.string().min(1),
  conversationId: z.string().min(1),
  scope: z.string().min(1),
  actionRequestId: z.string().min(1),
  /** `request`: the bot asks for an action (policy and identity, then a confirmation card). `execute`: the customer
   * confirmed and the action is about to run (the full gateway). */
  phase: z.enum(["request", "execute"]),
  kind: z.enum([
    "refund",
    "cancel",
    "modify_address",
    "modify_payment",
    "modify_items",
    "exchange",
    "escalate",
    "email",
  ]),
  details: z.record(z.string(), z.unknown()),
  /** The record the action changes. */
  targetRecordId: z.string().min(1).nullable(),
  simulated: z.boolean(),
  now: z.iso.datetime(),
  /** Set by staff when a staff approval is required and given. */
  staffApprovedBy: z.string().min(1).nullable(),
});
export type ActionReviewRequest = z.infer<typeof ActionReviewRequestSchema> & {
  details: ActionDetails;
};

/**
 * Workspace settings the graph uses. Defaults are chosen here and recorded in the agents README; each one is a
 * workspace setting, not a constant.
 */
export const ReviewSettingsSchema = z.object({
  /** Drafts per customer turn, counting the first: after this many, a reply still needing a fix is held. */
  maxAttempts: z.number().int().min(1).max(5).default(3),
  maxDraftChars: z.number().int().positive().default(4000),
  maxSentences: z.number().int().positive().default(40),
  maxLookups: z.number().int().positive().default(25),
  lookupTimeoutMs: z.number().int().positive().default(3000),
  /** Hold a reply when a sentence contains an id, amount, date or contact detail that no check could read. */
  holdOnUncheckedFigures: z.boolean().default(true),
  modelAssist: z
    .object({ claimRewrite: z.boolean(), correction: z.boolean() })
    .default({ claimRewrite: true, correction: true }),
  /** Actions above this amount also need a staff approval after the customer confirms. Null: never. */
  staffApprovalAboveCents: z.number().int().nonnegative().nullable().default(20_000),
  consentTtlMinutes: z.number().int().positive().max(60).default(10),
  ticketDueMinutes: z
    .object({
      URGENT: z.number().int().positive(),
      HIGH: z.number().int().positive(),
      NORMAL: z.number().int().positive(),
      LOW: z.number().int().positive(),
    })
    .default({ URGENT: 15, HIGH: 60, NORMAL: 240, LOW: 1440 }),
});
export type ReviewSettings = z.infer<typeof ReviewSettingsSchema>;
export const DEFAULT_SETTINGS: ReviewSettings = ReviewSettingsSchema.parse({});

export type ExtractedBy = "ENGINE" | "MODEL";
/** `derivedFrom`: a specialist's model-assisted restatement of another claim, checked by the engine in its own right. */
export type ReviewedClaim = Claim & { extractedBy: ExtractedBy; derivedFrom?: string };

export interface UncheckedSentence {
  index: number;
  text: string;
  reason: string;
}

export interface Coverage {
  sentences: number;
  /** Sentences at least one claim came from. */
  withClaims: number;
  /** Sentences with ids, amounts, dates or contact details that no claim covers. */
  unchecked: UncheckedSentence[];
}

export interface CorrectionItem {
  sentence: string | null;
  code: Finding["code"];
  problem: string;
  fix: string;
}

export interface CorrectionNote {
  /** The instruction sent to the chatbot. */
  message: string;
  items: CorrectionItem[];
  phrasedBy: "template" | "model";
}

export type Priority = "URGENT" | "HIGH" | "NORMAL" | "LOW";

export interface TicketProposal {
  priority: Priority;
  /** A short summary for staff, from the reasons only. */
  summary: string;
  dueAt: string;
  reasons: string[];
  simulated: boolean;
}

export const HOLD_MESSAGE = "A team member is checking this for you.";

export type Delivery =
  | { kind: "send"; text: string; badge: "checked" | "partly_checked"; notChecked: string[] }
  | { kind: "correct"; note: CorrectionNote }
  | { kind: "hold"; customerMessage: string; ticket: TicketProposal | null }
  | { kind: "advisory"; canSend: boolean; requiresOverride: boolean; overrideRecorded: boolean }
  | { kind: "report" };

export type Outcome = "PASS" | "FIX" | "HOLD";

export interface ReviewResult {
  reviewId: string;
  attempt: number;
  mode: ReviewMode;
  outcome: Outcome;
  report: CheckReport;
  claims: ReviewedClaim[];
  coverage: Coverage;
  /** Why the reply was held, in plain words, beyond the findings themselves. */
  holdReasons: string[];
  delivery: Delivery;
  receipt: Receipt | null;
  traceId: string;
  modelCalls: ModelCallRecord[];
}

export type ActionStatus = "BLOCKED" | "AWAITING_CONSENT" | "AWAITING_STAFF" | "APPROVED_TO_RUN";

export interface ConfirmationCard {
  actionRequestId: string;
  kind: ActionReviewRequest["kind"];
  details: ActionDetails;
  detailsHash: string;
  expiresAt: string;
  needsStaffApproval: boolean;
}

export interface ActionReviewResult {
  actionRequestId: string;
  phase: ActionReviewRequest["phase"];
  status: ActionStatus;
  findings: Finding[];
  reasons: string[];
  card: ConfirmationCard | null;
  receipt: Receipt | null;
  traceId: string;
}

export type { ConsentRecord };

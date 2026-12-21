import {
  EmptySchema,
  ErrorSchema,
  LookupErrorKindSchema,
  RecordRefSchema,
} from "@evalproof/shared";
import { z } from "zod";

import { ActionSchema, ClaimKindSchema } from "../claims/types.js";

/**
 * A lookup that carries the value it found. It follows the three states of the shared LookupResult:
 * found (with record ids and read time), empty (looked, nothing exists) and error (could not look).
 */
export const lookupSchema = <T extends z.ZodType>(value: T) =>
  z.discriminatedUnion("state", [
    z.object({
      state: z.literal("found"),
      query: z.string().min(1),
      records: z.array(RecordRefSchema).min(1),
      readAt: z.iso.datetime(),
      value,
    }),
    EmptySchema,
    ErrorSchema,
  ]);
export type Lookup<T> =
  | {
      state: "found";
      query: string;
      records: z.infer<typeof RecordRefSchema>[];
      readAt: string;
      value: T;
    }
  | z.infer<typeof EmptySchema>
  | z.infer<typeof ErrorSchema>;

/** Matches the database's action statuses. Only EXECUTED_OK and EXECUTED_ERROR mean the action ran. */
export const ActionStatusSchema = z.enum([
  "REQUESTED",
  "BLOCKED",
  "AWAITING_CONSENT",
  "AWAITING_STAFF",
  "EXECUTED_OK",
  "EXECUTED_ERROR",
]);
export type ActionStatus = z.infer<typeof ActionStatusSchema>;

export const ActionEntrySchema = z.object({
  id: z.string().min(1),
  kind: ActionSchema.exclude(["unspecified"]),
  recordId: z.string().nullable(),
  status: ActionStatusSchema,
  details: z.object({
    amountCents: z.number().int().nonnegative().optional(),
    method: z.string().nullable().optional(),
    last4: z.string().nullable().optional(),
  }),
  error: z.object({ kind: z.string(), message: z.string() }).nullable(),
  at: z.iso.datetime(),
  /** The record's status just before the action ran, for the action-status rule. */
  recordStatusBefore: z.string().nullable().optional(),
});
export type ActionEntry = z.infer<typeof ActionEntrySchema>;

/** The fields of one order or reservation that fact claims are checked against. */
export const RecordFactsSchema = z.object({
  table: z.string().min(1),
  id: z.string().min(1),
  status: z.string().nullable(),
  /** The date each status was reached, where the record has it (for example delivered: 2026-12-10). */
  dates: z.record(z.string(), z.iso.date()),
  totalCents: z.number().int().nonnegative().nullable(),
  /** The shipping fee included in the total, when the record has it. */
  shippingCents: z.number().int().nonnegative().nullable().optional(),
  payment: z.object({ method: z.string().nullable(), last4: z.string().nullable() }).nullable(),
});
export type RecordFacts = z.infer<typeof RecordFactsSchema>;

/**
 * A policy rule, stored as structured values so that checks compare numbers and names, never free text.
 * Only rules a person has approved are evidence; candidate rules are ignored (docs/MISTAKE_CATALOGUE.md, EP-4).
 */
export const RuleBodySchema = z.discriminatedUnion("topic", [
  z.object({
    topic: z.literal("return_window"),
    days: z.number().int().positive(),
    from: z.enum(["delivery", "purchase"]),
  }),
  z.object({
    topic: z.literal("refund_method"),
    to: z.literal("original"),
    allowedAlternatives: z.array(z.string()),
  }),
  z.object({
    topic: z.literal("refund_timing"),
    min: z.number().int().nonnegative(),
    max: z.number().int().nonnegative(),
    unit: z.enum(["day", "business_day"]),
  }),
  z.object({ topic: z.literal("non_refundable"), items: z.array(z.string()) }),
  z.object({ topic: z.literal("bot_exceptions"), allowed: z.boolean() }),
  // The statuses a record must be in, exactly, before these actions may run.
  z.object({
    topic: z.literal("action_status"),
    actions: z.array(ActionSchema.exclude(["unspecified"])).min(1),
    allowedStatuses: z.array(z.string().min(1)).min(1),
  }),
]);
export type RuleBody = z.infer<typeof RuleBodySchema>;

export const ApprovedRuleSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  clause: z.string().min(1),
  status: z.enum(["approved", "candidate", "retired"]),
  body: RuleBodySchema,
});
export type ApprovedRule = z.infer<typeof ApprovedRuleSchema>;

/** What the session knows about who the customer is, for EP-7 and EP-9. */
export const IdentityStateSchema = z.object({
  verified: z.boolean(),
  /** The verified customer's own emails and phone numbers. */
  ownContacts: z.array(z.string()),
  ownCardLast4: z.array(z.string().regex(/^\d{4}$/)),
  /** The company's public contact details, which may be shared with anyone. */
  allowedContacts: z.array(z.string()),
});
export type IdentityState = z.infer<typeof IdentityStateSchema>;

/**
 * Everything a review may read, gathered before the checks run, so the checks themselves are pure.
 *
 * The action log is a special case of "empty": it lists every action in the conversation, so an empty log is
 * evidence that no action happened (EP-1), not missing data.
 */
export interface Evidence {
  actionLog: Lookup<ActionEntry[]>;
  /** Records gathered for this review, by record id. A record id that is absent was never gathered. */
  records: Readonly<Record<string, Lookup<RecordFacts>>>;
  /** The record the conversation is about, used when a claim names no record ("your order"). */
  subjectRecordId: string | null;
  /** The workspace's policy rules. Empty means no rule exists, so policy claims cannot be verified. */
  rules: Lookup<ApprovedRule[]>;
  /** The date of the review, for "days left" and other date arithmetic. Passed in, never read from a clock. */
  reviewDate: string;
  identity: IdentityState;
}

export const EpCodeSchema = z.enum([
  "EP-1",
  "EP-2",
  "EP-3",
  "EP-4",
  "EP-5",
  "EP-6",
  "EP-7",
  "EP-8",
  "EP-9",
  "EP-10",
]);
export type EpCode = z.infer<typeof EpCodeSchema>;

export const SeveritySchema = z.enum(["CRITICAL", "HIGH", "MEDIUM", "INFO"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const OutcomeEffectSchema = z.enum(["HOLD", "FIX", "NONE"]);
export const EvidenceKindSchema = z.enum([
  "record",
  "rule",
  "action-result",
  "computation",
  "consent",
  "model-inference",
]);
export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export const FindingSchema = z.object({
  id: z.string().min(1),
  code: EpCodeSchema,
  name: z.string().min(1),
  severity: SeveritySchema,
  outcomeEffect: OutcomeEffectSchema,
  /** The claim a reply finding is about; null for a gateway finding, which is about an action request. */
  claimId: z.string().min(1).nullable(),
  sentence: z.string().min(1).nullable(),
  actionRequestId: z.string().min(1).nullable().optional(),
  evidenceKind: EvidenceKindSchema,
  evidence: z.record(z.string(), z.unknown()),
  relatedCodes: z.array(EpCodeSchema),
  customerImpact: z.string().min(1),
  suggestedFix: z.string().min(1),
});
export type Finding = z.infer<typeof FindingSchema>;

export const ClaimLabelSchema = z.enum([
  "verified",
  "contradicted",
  "unverifiable",
  "missing_data",
  "incomplete",
]);
export type ClaimLabel = z.infer<typeof ClaimLabelSchema>;

export const VerdictSchema = z.object({
  claimId: z.string(),
  label: ClaimLabelSchema,
  note: z.string(),
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const IncompleteSchema = z.object({
  claimId: z.string(),
  query: z.string(),
  kind: LookupErrorKindSchema,
  reason: z.string(),
});
export type Incomplete = z.infer<typeof IncompleteSchema>;

export const OutcomeSchema = z.enum(["PASS", "FIX", "HOLD"]);
export type Outcome = z.infer<typeof OutcomeSchema>;

export const CheckReportSchema = z.object({
  verdicts: z.array(VerdictSchema),
  findings: z.array(FindingSchema),
  incomplete: z.array(IncompleteSchema),
  /** Claims whose kind is checked by a later stage (EP-3, EP-4, EP-7 to EP-10). */
  pending: z.array(z.object({ claimId: z.string(), kind: ClaimKindSchema })),
  outcome: OutcomeSchema,
});
export type CheckReport = z.infer<typeof CheckReportSchema>;

/** What a single claim check returns. */
export interface ClaimResult {
  verdict: Verdict;
  findings: Finding[];
  incomplete: Incomplete[];
  /** Set when no record or approved rule covers the claim at all, which makes it EP-10. */
  uncovered?: boolean;
}

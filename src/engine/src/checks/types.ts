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
  payment: z.object({ method: z.string().nullable(), last4: z.string().nullable() }).nullable(),
});
export type RecordFacts = z.infer<typeof RecordFactsSchema>;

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
  claimId: z.string().min(1),
  sentence: z.string().min(1),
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
}

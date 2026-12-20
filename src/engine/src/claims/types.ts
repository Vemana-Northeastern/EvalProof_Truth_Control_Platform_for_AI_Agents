import { z } from "zod";

/** Bump when a rule changes, so every stored claim says which rules produced it. */
export const EXTRACTOR_VERSION = "rules-1";

export const SentenceSchema = z.object({
  index: z.number().int().nonnegative(),
  text: z.string().min(1),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
export type Sentence = z.infer<typeof SentenceSchema>;

/** What a claim is about, which decides the check that reads it (docs/MISTAKE_CATALOGUE.md). */
export const ClaimKindSchema = z.enum([
  "action", // EP-1, EP-6: something was (or will be) done
  "fact", // EP-2: a value in a record
  "computation", // EP-3: a figure derived from records
  "policy", // EP-4: what the rules allow
  "promise", // EP-8: a future outcome
  "disclosure", // EP-7, EP-9: personal data in the reply
  "opinion", // EP-10: not checkable
]);
export type ClaimKind = z.infer<typeof ClaimKindSchema>;

/** For action claims: whether the reply says the action happened. Only "completed" can be EP-1 or EP-6. */
export const ModalitySchema = z.enum([
  "completed",
  "offer",
  "future",
  "failed",
  "negated",
  "unclear",
]);
export type Modality = z.infer<typeof ModalitySchema>;

export const ActionSchema = z.enum([
  "refund",
  "cancel",
  "modify_address",
  "modify_payment",
  "modify_items",
  "exchange",
  "escalate",
  "email",
  "unspecified", // "Done!", "All sorted." with no named action
]);
export type Action = z.infer<typeof ActionSchema>;

export const AmountSchema = z.object({
  text: z.string(),
  cents: z.number().int().nonnegative(),
  currency: z.literal("USD"),
});
export type Amount = z.infer<typeof AmountSchema>;

export const DateMentionSchema = z.object({
  text: z.string(),
  /** Calendar date resolved against the review date, or null when it cannot be resolved. */
  iso: z.iso.date().nullable(),
});
export type DateMention = z.infer<typeof DateMentionSchema>;

export const DurationSchema = z.object({
  text: z.string(),
  min: z.number().int().nonnegative(),
  max: z.number().int().nonnegative(),
  unit: z.enum(["day", "business_day", "week", "hour"]),
});
export type Duration = z.infer<typeof DurationSchema>;

export const PaymentRefSchema = z.object({
  text: z.string(),
  method: z.string().nullable(),
  last4: z
    .string()
    .regex(/^\d{4}$/)
    .nullable(),
});
export type PaymentRef = z.infer<typeof PaymentRefSchema>;

export const EntitiesSchema = z.object({
  recordIds: z.array(z.string()),
  amounts: z.array(AmountSchema),
  dates: z.array(DateMentionSchema),
  durations: z.array(DurationSchema),
  paymentRefs: z.array(PaymentRefSchema),
  statuses: z.array(z.string()),
  fullCardNumbers: z.array(z.string()),
  phones: z.array(z.string()),
  emails: z.array(z.string()),
});
export type Entities = z.infer<typeof EntitiesSchema>;

export const ClaimSchema = z.object({
  id: z.string(),
  sentenceIndex: z.number().int().nonnegative(),
  sentence: z.string(),
  kind: ClaimKindSchema,
  modality: ModalitySchema.nullable(),
  action: ActionSchema.nullable(),
  entities: EntitiesSchema,
  /** The phrases that triggered this claim, so staff can see why it was extracted. */
  cues: z.array(z.string()),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const ExtractionResultSchema = z.object({
  sentences: z.array(SentenceSchema),
  claims: z.array(ClaimSchema),
  extractor: z.object({ by: z.literal("ENGINE"), version: z.string() }),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const ExtractOptionsSchema = z.object({
  /** The date the reply is reviewed on, used to resolve "tomorrow" and dates without a year. */
  referenceDate: z.iso.date(),
});
export type ExtractOptions = z.infer<typeof ExtractOptionsSchema>;

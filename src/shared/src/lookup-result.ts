/**
 * Every data access used by a review returns exactly one of three states.
 *
 * - `found`: one or more matching records, with their ids and the time they were read.
 * - `empty`: the lookup ran and nothing matched.
 * - `error`: the lookup could not run (database down, timeout, malformed input, permission).
 *
 * "Nothing found" and "could not look" must never be confused: an `error` marks the review
 * incomplete, while `empty` can make a claim "missing data". See docs/DATA_PLAN.md, section 5.
 */
import { z } from "zod";

export const RecordRefSchema = z.object({
  table: z.string().min(1),
  id: z.string().min(1),
});
export type RecordRef = z.infer<typeof RecordRefSchema>;

export const FoundSchema = z.object({
  state: z.literal("found"),
  query: z.string().min(1),
  records: z.array(RecordRefSchema).min(1),
  readAt: z.iso.datetime(),
});

export const EmptySchema = z.object({
  state: z.literal("empty"),
  query: z.string().min(1),
  readAt: z.iso.datetime(),
});

export const LookupErrorKindSchema = z.enum([
  "unavailable",
  "timeout",
  "malformed_input",
  "permission_denied",
]);

export const ErrorSchema = z.object({
  state: z.literal("error"),
  query: z.string().min(1),
  kind: LookupErrorKindSchema,
  message: z.string().min(1),
});

export const LookupResultSchema = z.discriminatedUnion("state", [
  FoundSchema,
  EmptySchema,
  ErrorSchema,
]);
export type LookupResult = z.infer<typeof LookupResultSchema>;

/** True only when the lookup ran to completion (found or empty). An error is never "complete". */
export function isComplete(result: LookupResult): boolean {
  return result.state !== "error";
}

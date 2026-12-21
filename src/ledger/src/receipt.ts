import { z } from "zod";

import { canonicalJson, type JsonValue } from "./canonical.js";

/** The previous hash of the first receipt in a workspace's chain. */
export const GENESIS_HASH = "0".repeat(64);

/** Prefixed to the canonical text, so a receipt hash can never be confused with another hash in the system. */
export const HASH_DOMAIN = "evalproof.receipt.v1\n";

const HEX64 = /^[0-9a-f]{64}$/;

const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.null(),
    z.boolean(),
    z.number().int(),
    z.string(),
    z.array(jsonValue),
    z.record(z.string(), jsonValue),
  ]),
);

/**
 * Matches the database's receipts table. Every field except the hash itself, and the database row id, is covered by
 * the hash. Any other field is refused, so an export cannot carry text that looks signed but is not.
 */
export const ReceiptSchema = z.strictObject({
  id: z.string().min(1).optional(),
  workspaceId: z.string().min(1),
  seq: z.number().int().positive(),
  prevHash: z.string().regex(HEX64),
  hash: z.string().regex(HEX64),
  kind: z.string().min(1),
  subjectId: z.string().min(1),
  payload: jsonValue,
  createdAt: z.iso.datetime(),
});
export type Receipt = z.infer<typeof ReceiptSchema>;

export type NewReceipt = Pick<
  Receipt,
  "workspaceId" | "kind" | "subjectId" | "payload" | "createdAt"
>;

async function sha256Hex(text: string): Promise<string> {
  // Web Crypto, so the same code runs in Node and in the browser verifier.
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The hash a receipt should have, computed from every field except its stored hash. */
export async function receiptHash(r: Omit<Receipt, "hash">): Promise<string> {
  const { workspaceId, seq, prevHash, kind, subjectId, payload, createdAt } = r;
  return sha256Hex(
    HASH_DOMAIN +
      canonicalJson({ workspaceId, seq, prevHash, kind, subjectId, payload, createdAt }),
  );
}

/** The next receipt after `head` (null for a workspace's first receipt). */
export async function appendReceipt(head: Receipt | null, next: NewReceipt): Promise<Receipt> {
  if (head !== null && head.workspaceId !== next.workspaceId) {
    throw new Error(
      `cannot append a receipt for workspace ${next.workspaceId} to workspace ${head.workspaceId}'s chain`,
    );
  }
  const unsigned = {
    ...next,
    seq: head === null ? 1 : head.seq + 1,
    prevHash: head === null ? GENESIS_HASH : head.hash,
  };
  return { ...unsigned, hash: await receiptHash(unsigned) };
}

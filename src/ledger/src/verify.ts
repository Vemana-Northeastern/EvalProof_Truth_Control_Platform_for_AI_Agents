import { GENESIS_HASH, type Receipt, ReceiptSchema, receiptHash } from "./receipt.js";

export type BreakReason =
  | "malformed"
  | "bad_start"
  | "seq_gap"
  | "workspace_mismatch"
  | "prev_hash_mismatch"
  | "hash_mismatch"
  | "head_mismatch";

export interface BrokenLink {
  /** Position in the list that was checked. */
  index: number;
  /** The receipt's own sequence number, when it could be read. */
  seq: number | null;
  reason: BreakReason;
  detail: string;
}

export interface VerifyResult {
  ok: boolean;
  /** Receipts checked before the first broken link, or all of them. */
  checked: number;
  firstBroken: BrokenLink | null;
  /** The last receipt's position and hash, to record and check against later. */
  head: { seq: number; hash: string } | null;
}

export interface VerifyOptions {
  /** A head recorded earlier. Without one, receipts removed from the end of the chain cannot be detected. */
  expectedHead?: { seq: number; hash: string };
}

/**
 * Recompute a workspace's chain from its first receipt and report the first broken link. Every receipt must parse,
 * follow the previous one in sequence, belong to the same workspace, point at the previous receipt's hash, and have
 * the hash its own fields give. The verifier never throws on bad input: a malformed export is a broken link.
 */
export async function verifyChain(
  receipts: readonly unknown[],
  options: VerifyOptions = {},
): Promise<VerifyResult> {
  const broken = (
    index: number,
    seq: number | null,
    reason: BreakReason,
    detail: string,
  ): VerifyResult => ({
    ok: false,
    checked: index,
    firstBroken: { index, seq, reason, detail },
    head: null,
  });

  let prev: Receipt | null = null;
  for (const [index, raw] of receipts.entries()) {
    const parsed = ReceiptSchema.safeParse(raw);
    if (!parsed.success) {
      return broken(
        index,
        null,
        "malformed",
        parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      );
    }
    // Hash the receipt exactly as given. The parsed copy is only for validation: copying can change keys such as
    // "__proto__", which would make an honest receipt look tampered with.
    const r = raw as Receipt;
    if (prev === null) {
      if (r.seq !== 1 || r.prevHash !== GENESIS_HASH) {
        return broken(
          index,
          r.seq,
          "bad_start",
          "the first receipt must have seq 1 and the genesis previous hash",
        );
      }
    } else {
      if (r.seq !== prev.seq + 1) {
        return broken(index, r.seq, "seq_gap", `expected seq ${prev.seq + 1}, found ${r.seq}`);
      }
      if (r.workspaceId !== prev.workspaceId) {
        return broken(
          index,
          r.seq,
          "workspace_mismatch",
          `receipt belongs to ${r.workspaceId}, the chain to ${prev.workspaceId}`,
        );
      }
      if (r.prevHash !== prev.hash) {
        return broken(
          index,
          r.seq,
          "prev_hash_mismatch",
          `previous hash does not match receipt ${prev.seq}'s hash`,
        );
      }
    }
    const expected = await receiptHash(r);
    if (r.hash !== expected) {
      return broken(
        index,
        r.seq,
        "hash_mismatch",
        "the stored hash does not match the receipt's fields",
      );
    }
    prev = r;
  }

  const head = prev === null ? null : { seq: prev.seq, hash: prev.hash };
  const want = options.expectedHead;
  if (want !== undefined && (head === null || head.seq !== want.seq || head.hash !== want.hash)) {
    return broken(
      receipts.length,
      head?.seq ?? null,
      "head_mismatch",
      `expected the chain to end at seq ${want.seq}; it ends at ${head === null ? "nothing" : `seq ${head.seq}`}`,
    );
  }
  return { ok: true, checked: receipts.length, firstBroken: null, head };
}

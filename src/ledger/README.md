# @evalproof/ledger

Hash-chained receipts and an independent verifier (ADR 0010). Every review decision and gateway decision is written as
a receipt that contains the previous receipt's hash, so editing, removing or reordering a past receipt breaks the
chain from that point on. The package uses only Web Crypto and zod, so the same verifier runs in Node and in the
browser.

```ts
import { appendReceipt, verifyChain } from "@evalproof/ledger";

const receipt = await appendReceipt(head, { workspaceId, kind: "review", subjectId, payload, createdAt });
const result = await verifyChain(receipts, { expectedHead });
// result.ok, result.firstBroken: { index, seq, reason, detail }, result.head: { seq, hash }
```

## What is hashed

`hash = SHA-256("evalproof.receipt.v1\n" + canonical JSON of { workspaceId, seq, prevHash, kind, subjectId, payload,
createdAt })`. The first receipt of a workspace has `seq` 1 and a previous hash of 64 zeros.

- The workspace, position and creation time are inside the hash, so a receipt cannot be moved to another workspace,
  renumbered or re-dated without detection.
- The canonical JSON sorts object keys at every level and keeps strings exactly. It refuses fractions, numbers outside
  the safe range, `undefined`, and anything that is not plain data, because those have no single text form. Money is
  stored in whole cents.
- The prefix keeps a receipt hash distinct from any other hash in the system.

## What the verifier checks

For each receipt, in order: it parses, with no fields beyond the hashed ones and the database row `id`; it follows the
previous one in sequence; it belongs to the same workspace; it points at the previous receipt's hash; and its stored
hash matches its fields. The first failure is reported with its position and reason (`malformed`, `bad_start`,
`seq_gap`, `workspace_mismatch`, `prev_hash_mismatch`, `hash_mismatch`, `head_mismatch`). Bad input is reported, never
thrown.

## How it was tested

- Two reference hashes computed outside this code with `shasum -a 256`, one with non-ASCII text, so the hash format
  cannot drift unnoticed.
- Property tests at 1,000 random cases each: any change to any one field of any receipt is caught at that receipt;
  any removal or swap inside a chain is caught; canonical JSON survives a parse and re-serialise unchanged, and equal
  text only comes from equal values.
- 4 weak-spot tests, of which 2 failed at first. An export could carry an extra field such as `"outcome": "PASS"`
  that no hash covered, and it was silently ignored. A payload with a `__proto__` key, read back from JSON, made an
  honest receipt look tampered with, because the validated copy changed that key. The verifier now refuses extra
  fields and hashes the receipt exactly as given.

## Known limits

- Tamper-evident, not tamper-proof. Someone who can write to the database can rewrite a receipt and every receipt
  after it, recomputing all the hashes; the chain will verify. Receipts removed from the end are also invisible.
  Both are caught only by checking against a head (`seq` and `hash`) recorded somewhere they cannot reach, which is
  what `expectedHead` is for. Publishing heads outside the database is future work.
- Deleting a workspace's whole chain is not detected.
- The verifier says which receipt and which check failed, not which field changed. Naming the field needs an
  unedited copy to compare with.

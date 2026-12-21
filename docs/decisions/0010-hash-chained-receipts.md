# ADR 0010: Hash-chained receipt ledger with an independent verifier

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

Staff, auditors and customers need to trust that a past decision was not quietly edited.

## Decision

- Each decision writes a receipt containing the previous receipt's hash. The receipt's own hash is SHA-256 over a
  canonical serialisation.
- An independent verifier (`src/ledger`, also bundled for the browser) recomputes the chain and reports the first
  broken link.
- The ledger is described as **tamper-evident**: edits are detectable. It is not tamper-proof, since someone with
  database access can still delete everything.

## Alternatives considered

- **Plain audit table.** Rejected: an edit leaves no trace.
- **External blockchain or timestamping service.** Rejected for version 0.1: an external dependency and cost. Periodic
  anchoring of the chain head is noted as possible future work.

## Consequences

- The verifier can be tested with property tests (any single-field edit breaks verification).
- Serialisation must be canonical and stable across versions.

## Implementation notes (2026-12-20)

- The hash also covers the workspace id and the creation time, not only the sequence, previous hash, kind, subject and
  payload, so a receipt cannot be moved between workspaces or re-dated without detection. A version prefix
  (`evalproof.receipt.v1`) is hashed first, so the format can change later without old and new hashes being confused.
- The verifier accepts a recorded chain head. Without one, receipts removed from the end of the chain, or a chain
  rewritten from some point onward with every hash recomputed, cannot be detected. Details and tests are in
  `src/ledger/README.md`.

# ADR 0002: Records and approved rules decide verdicts; models only assist with language

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

A model asked "is this reply true?" can be persuaded, can be inconsistent between runs, and cannot be audited the way code can. The product's value is that a verdict can be believed and traced to evidence.

## Decision

- The decision engine (`src/engine`) is pure, deterministic code. Given claims, evidence (records with ids) and approved rules, it returns findings with EP codes and an outcome.
- Models may propose claims from free text, read policy text into candidate rules (which a person approves), and phrase correction notes. Their output is never evidence.
- When no record supports or contradicts a claim, the claim is EP-10 (can't verify), never verified.

## Alternatives considered

- **Model as judge.** Rejected as the decision-maker. It is kept as a baseline in the evaluation, measured on the same
  cases.
- **Hybrid voting between model and engine.** Rejected: a vote lets a fluent model outvote a missing record.

## Consequences

- Verdicts are reproducible and unit-testable without a model.
- Claim extraction becomes the hard part. Phrasings the extractor misses are a known limitation, and are measured as
  coverage.

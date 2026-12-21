# ADR 0008: Repository layout

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

The repository must be easy for a maintainer or an auditor to navigate, with code, instructions, data, reports and generated output clearly separated.

## Decision

```
src/        application code (web, api, demo_bot, engine, agents, ledger, tracing, sdk, cli, mcp_guard, shared)
scripts/    Python evaluation and checking scripts
recipes/    AI-facing instructions file and human-facing card
data/       seeds/ and benchmark/ committed; private/ ignored
reports/    committed evidence produced by runs (evaluation results, gate outputs, audit reports)
output/     generated files, ignored, never the source of truth
tests/      end-to-end and cross-service tests
docs/       requirements, architecture, decisions, guides
```
- Naming: Python `snake_case.py`, TypeScript `kebab-case.ts`, React components `PascalCase.tsx`.

## Alternatives considered

- **apps/ and packages/ (a common monorepo convention).** Rejected in favour of `src/`, which keeps code in a single
  root that matches the `scripts/` / `data/` / `reports/` / `output/` split.

## Consequences

- The pnpm workspace globs point at `src/*`.
- Reports are committed as evidence. Anything regenerable goes in `output/`.

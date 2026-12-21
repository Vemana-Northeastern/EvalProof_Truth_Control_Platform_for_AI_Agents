# Contributions

| | |
|---|---|
| **Date** | 2026-12-20 |

## 1. Starting sources and licences

- Open-source libraries, used as published under their licences: LangGraph.js and `@langchain/core` (MIT), the
  Anthropic TypeScript SDK (MIT), Next.js and React (MIT), Tailwind CSS (MIT), Zod (MIT), Vitest and fast-check (MIT),
  Prisma (Apache-2.0), and on the Python side pandas, SciPy, statsmodels, pytest, ruff and mypy (BSD, MIT or similar).
  Exact versions are pinned in `pnpm-lock.yaml` and `uv.lock`.
- τ²-bench: used only through a pinned clone by `scripts/harness/tau2_policy_mismatch.py` for prediction P1; none of
  its code or data is copied into this repository.
- Claude models (Haiku, Sonnet, Opus), reached through Claude Code's `claude -p` with the author's university account;
  on the live site only, through the Anthropic API with a disclosed key (ADR 0006, amendment 2).
- No code, text or design was copied from other people's projects.

## 2. What I personally attempted or built

I chose the problem and designed the product: the separate chatbot, code that decides and agents that only gather
evidence, consent bound to the exact action, receipts, the mistake catalogue, the roles, and the validation plan. I set
every requirement, made every decision recorded in `docs/decisions/`, wrote the predictions before the runs, reviewed
and approved each step before it was built or committed, checked the website myself, and rejected work that did not
meet the standard (for example the first website, and the start flow that did not let a visitor choose a role).

## 3. What Claude (AI) contributed

Under my direction, Claude (Claude Code) wrote most of the code, tests and documents, ran the checks, the benchmark and
the live runs, and found and fixed the faults those runs exposed. Helper agents started by Claude built parts of the
website and ran the live end-to-end checks; Claude reviewed their work before anything was committed. Each step is
dated in `FRICTIONAL.md` under "What Claude or another person contributed", and commits carry a co-author line.

## 4. What other people contributed

No one else contributed to this repository beyond the authors of the open-source libraries listed above.

## 5. What was checked, and how

- Every package's tests (`npx pnpm@9.15.9 verify`) and the Python tests (`uv run pytest`).
- The benchmark with known answers, scored by `scripts/evaluate_benchmark.py`, compared with two baselines on the same
  cases (`scripts/compare_checkers.py`).
- Live runs with real models, including a full check through the website (`reports/demo_bot/website-ui-e2e.json`).
- The ethics gate (secrets, personal data, unsourced numbers, overclaiming) and the number-provenance check.
- The Frictional audit (`reports/frictional/`).

## 6. What is model-generated, and how it is labelled

- Agent outputs inside a review (claim readings, correction notes, ticket summaries, staff reports) are model
  inference; they never decide a verdict, and code guards check their quotes and figures. `ATTESTATION.md` lists them
  as model-inference.
- The chatbot's replies in the demo are model-generated and reviewed before display.
- Most of the repository's code and prose was drafted by Claude and reviewed by me, as stated in section 3.

## 7. Licence of this repository

MIT (`LICENSE`).

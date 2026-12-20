# EvalProof: Truth Control Platform for AI Agents

**Status: in development.** The repository was created on 2026-12-20. The foundations exist (shared schemas, the
database schema, the ethics gate and their tests), and the first stages of the checking engine are built and tested
(`src/engine`): claim extraction, checks for all ten mistake types (EP-1 to EP-10), and the action gateway that blocks
any action the customer did not confirm exactly or the policy does not allow. A harness runs the τ²-bench retail tools
against their own written policy (P1). A hash-chained receipt ledger and its independent verifier are built
(`src/ledger`). The review graph (`src/agents`) reviews every chatbot draft and action request, writes receipts to the
ledger, and drives a customer conversation through corrections and holds. Its agents use Claude through `claude -p`
(no key). Staff-side agents turn policy documents into rules a person approves, write test scenarios and attacks with
sealed answers, build regression cases, group repeated mistakes into incidents and write reports from computed figures.
A few runs with real Claude have been made so far; tests use scripted and recorded replies. The demo chatbot
(`src/demo_bot`) runs on Claude Haiku, with careful, sloppy and buggy versions and fault switches, and has been reviewed
end to end by the agents. The API and the website do not exist yet, so
this README makes no claims about what the system does. The full README (what it is, how to run it, how it was
validated, and why each decision was made) will replace this file once those parts exist.

Working log: [FRICTIONAL.md](FRICTIONAL.md) · Predictions made before building: [PREDICTIONS.md](PREDICTIONS.md) ·
Run log: [RUN_LOG.md](RUN_LOG.md) · Design documents: [docs/](docs/)

## Install

Requirements: Node 24 (see `.nvmrc`), pnpm 9 (run through `npx`, no global install needed), Python 3.12 with
[uv](https://docs.astral.sh/uv/), Docker, and gitleaks (for the ethics gate).

```bash
git clone <this repository> && cd EvalProof_Truth_Control_Platform_for_AI_Agents
npx pnpm@9.15.9 install --frozen-lockfile   # TypeScript dependencies, exactly as locked
uv sync --locked                            # Python dependencies into .venv, exactly as locked
docker compose up -d                        # local Postgres (port 5433) and Redis; no passwords
```

## Usage (what can be run today)

| Command | What it does | Needs a model? | Needs internet? |
|---|---|---|---|
| `npx pnpm@9.15.9 verify` | Formatting, lint, type checks and TypeScript unit tests | No | No |
| `npx pnpm@9.15.9 --filter @evalproof/db test:db` | Applies migrations and runs database integration tests | No | No (needs Docker) |
| `npx pnpm@9.15.9 --filter @evalproof/engine test` | Claim extraction, the ten checks and the action gateway, including property tests | No | No |
| `npx pnpm@9.15.9 --filter @evalproof/ledger test` | The receipt ledger and its verifier, including property tests that edit, remove and reorder receipts | No | No |
| `npx pnpm@9.15.9 --filter @evalproof/agents test` | The review graph, the action path and full customer conversations with a scripted chatbot and recorded model replies | No | No |
| `EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter @evalproof/agents exec vitest run` | One review with real Claude models; saves the replies for replay and writes `reports/agents/claude-smoke.json` | Yes: `claude -p` with your Northeastern login | Yes |
| `npx pnpm@9.15.9 --filter @evalproof/demo-bot test` | The demo chatbot: tools, variants, every fault switch producing its finding through the real runner, model clients and health | No | No |
| `EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter @evalproof/demo-bot exec vitest run` | The real chatbot (Claude Haiku through `claude -p`): tool use on 10 requests, then two turns reviewed by the agents; writes `reports/demo_bot/claude-live.json` | Yes: `claude -p` | Yes |
| `uv run pytest` | Python tests (statistics, run log, number check, ethics gate) | No | No |
| `uv run python -m scripts.gates.ethics_gate` | Privacy and honesty gate; appends to `RUN_LOG.md` | No | No |
| `uv run python -m scripts.plan_sample_size` | Checks that each planned case count can test its prediction; writes `reports/sanity/sample_size.json` | No | No |
| `uv run python -m scripts.inspect_tau2_results --tau2-root <clone>` | Counts from the pinned τ²-bench release (clone steps in the script's header); writes `reports/sanity/tau2_results.json` | No | Only for the clone |
| `uv run --project <clone> --frozen python -I scripts/harness/tau2_policy_mismatch.py --tau2-root <clone> --variant lenient` (or `strict`) | P1: runs the real τ²-bench retail tools with the published or the strict status check (setup in the script's header); writes `reports/harness/p1-<variant>.json` | No | Only for the clone and its packages |

No step in the submitted code or the local run needs an API key: the agents and the chatbot use `claude -p` with the
signed-in account. **Disclosure:** the live deployed app alone reaches Claude through the Anthropic API with a key the
author pays for, held only in Vercel's settings (ADR 0006, amendment 2). It is never in the repository or its history.

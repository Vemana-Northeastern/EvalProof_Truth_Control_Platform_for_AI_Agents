# EvalProof: Truth Control Platform for AI Agents

**Live demo:** https://evalproof-omega.vercel.app · **Video (5:58):** https://evalproof-omega.vercel.app/evalproof-demo.mp4 · **Pull request:** [#1](https://github.com/Vemana-Northeastern/EvalProof_Truth_Control_Platform_for_AI_Agents/pull/1)

## What it is

EvalProof sits between a customer-service chatbot and its customers: every reply and every action the chatbot
attempts is checked against the company's records and approved rules before the customer sees it. A team of
LangGraph agents finds the claims and the evidence, plain code decides (send, fix or hold), actions run only after the
customer confirms the exact details, and every decision is written to a hash-chained receipt.

## Architecture

```mermaid
flowchart LR
    customer(["Customer"]) <--> runner["Conversation runner<br/>(EvalProof's front door)"]
    runner <-- "asks for a draft · gets a draft or an action request" --> bot["Chatbot<br/>separate service · Claude Haiku"]
    runner -- "every draft" --> graph
    subgraph graph["Review graph (LangGraph.js)"]
        direction TB
        par["Coordinator · Claim Extractor · Privacy Scan<br/>(in parallel, join at a gate)"] --> ev["Evidence Finder<br/>(read-only lookups)"]
        ev --> spec["Only the specialists needed:<br/>Fact · Calculator · Policy · Action · Privacy"]
        spec --> judge["Judge: plain code, EP-1 … EP-10"]
        judge -- "FIX" --> corr["Corrector"]
        judge --> rw["Receipt Writer"]
        corr --> rw
        rw --> hand["Hand-off (on HOLD)"]
    end
    data[("Company data<br/>records · action log · approved rules")] -. "read only" .-> ev
    corr -- "note: redraft, checked again" --> bot
    judge -- "PASS: shown with ✓ checked" --> runner
    hand -- "ticket" --> console["Staff console<br/>tickets · findings · traces · settings"]
    staff(["Staff"]) <--> console
    rw --> ledger[("Hash-chained receipts")]
    runner -- "confirmed card" --> gate["Action gateway<br/>consent hash · runs once · EP-5 on change"]
    gate -- "writes once, after consent" --> data
```

The customer only ever talks to EvalProof's runner, which asks the separate chatbot for a draft and shows only what
passed. Staff never talk to the chatbot: they see EvalProof's tickets, findings, traces and settings. The same diagram,
animated, is on the website's home page.

## The website

`src/web` is one Next.js app (its route handlers are the back end). Each visitor gets an isolated session with a
made-up display name only, and chooses a role:

- **Customer:** chat with a sample shop's support bot (Claude Haiku). Every reply arrives with ✓ checked or ◐ partly
  checked and its proof; refunds and cancellations come as cards with the exact details to confirm; held replies say a
  person is checking.
- **Staff:** tickets for held replies with the text the customer never saw, findings with claimed-versus-recorded
  evidence, a trace of every agent step and model call, the action log, a staff approval limit, and fault switches that
  make the bot misbehave on purpose.
- **Your own company:** instead of the sample shop, a visitor can enter a made-up company's orders and policy; the
  policy fields become EvalProof's approved rules and the chatbot's policy text. Personal-looking data is refused.
- Also: a scripted guided tour, a user and technical guide, a browser receipt verifier, and a changelog from git.

## How to run it

From a fresh clone (requirements and every command are listed under [Install](#install) and [Usage](#usage-what-can-be-run-today)):

```bash
npx pnpm@9.15.9 install --frozen-lockfile && uv sync --locked   # dependencies, exactly as locked
npx pnpm@9.15.9 verify                                          # format, lint, types and all TypeScript tests (no model, no network)
uv run pytest                                                   # Python tests (no model, no network)
cd src/agents && EVALPROOF_BENCH=1 npx vitest run && cd ../..   # the benchmark (no model, no network)
uv run python -m scripts.evaluate_benchmark                     # scores it into reports/eval/results.json
uv run python -m scripts.gates.ethics_gate                      # privacy and honesty gate
npx pnpm@9.15.9 --filter @evalproof/web dev                     # the website on http://localhost:3000 (the chat needs `claude` signed in)
```

## How I validated it

- **Known answers, both kinds.** A benchmark of chatbot replies with one planted mistake each, beside correct replies,
  each with its expected outcome. Both errors are counted: missed mistakes and false alarms, per mistake type.
- **Results (first run, no tuning after it):** EvalProof stopped 200/210[^ep] planted mistakes and named the exact
  code in 170/210[^code]. On correct replies it raised 20/150[^fa] false alarms, 13.3%[^farate], above the target set
  in advance (prediction P3 did not hold; see [PREDICTIONS.md](PREDICTIONS.md)).
- **Baselines on the same inputs.** The chatbot alone stops nothing (0/210[^alone]); a keyword checker stopped
  160/210[^kw] with 10/150[^kwfa] false alarms. Where they disagree: EvalProof alone caught 50[^onlyep] mistakes
  (templates f04, f05, f06, f19, f20), the keyword checker alone caught 10[^onlykw] (template f11, a phrasing EvalProof
  missed), and no planted mistake got past both (0[^neither]). On correct replies, EvalProof alone raised 20[^onlyepfa]
  false alarms (c12, c13) and the keyword checker alone 10[^onlykwfa] (c03). Script: `scripts/compare_checkers.py`.
- **The whole product through its own website.** A browser driven like a visitor, with a customer tab and a staff tab
  on one session and real models, passed 22 of 22[^ui] steps: a checked answer and its proof, a refund card confirmed,
  held for staff approval and run once, a declined cancellation, two fault switches caught (EP-2, EP-9), tickets, and
  receipts verified and tampered (`reports/demo_bot/website-ui-e2e.json`). Earlier runs of the same check found five
  real bugs, each fixed test-first.
- **Consent gateway:** changed, expired, reused or missing consents were blocked 48/48[^gw]; exact matches were wrongly
  blocked 0/6[^gwok].
- **Labels checked, not just flags.** Reading the misses found one label error of mine (f09 expects EP-4, but the
  fixture has no rule for it, so EP-8 is right); it is reported as a miss, unedited.
- **Determinism:** identical results across 3[^rep] repeats, and 0[^calls] model calls inside any decision.
- **Real models, real runs.** Live runs with the real chatbot (Claude Haiku) and agents found faults the constructed
  cases did not (an order date checked against the ship date, an example order number held as unchecked, a negated
  refund passing); each was fixed test-first and the benchmark re-run unchanged (`reports/eval/results-run2.json`,
  `results-run3.json`). Full account: [HONEST_RUN.md](HONEST_RUN.md); what is checked versus inferred:
  [ATTESTATION.md](ATTESTATION.md).
- **What it cannot know:** whether the records themselves are right, whether an exception would be fair, and anything
  no record or rule covers (labelled "can't verify", never "verified"). The benchmark is constructed by the author;
  natural conversations are few.

## Why I made my decisions

| Decision | Rejected alternative | Why |
|---|---|---|
| Code decides; models only find claims and evidence ([ADR 0002](docs/decisions/0002-records-decide-not-models.md)) | A model judging replies | A verdict must be repeatable and point at a record; a model's reading can change between runs |
| The chatbot is a separate service ([ADR 0001](docs/decisions/0001-separate-chatbot-service.md)) | Checks inside the bot's prompt | A prompt can be ignored; a service boundary cannot |
| Consent bound to a hash of the exact action ([ADR 0003](docs/decisions/0003-consent-bound-to-exact-action.md)) | "The customer said yes" | A yes to $40 must not authorise $45 |
| LangGraph review graph with parallel first steps ([ADR 0005](docs/decisions/0005-langgraph-review-graph.md)) | One large prompt | Each agent has one job, its own model and a deterministic fallback |
| Claude through `claude -p` locally; a disclosed key only on the live site ([ADR 0006](docs/decisions/0006-no-api-keys-model-access.md)) | Keys in the code; a local open model | No secret in the repository; the open model was too slow and unreliable at tool use |
| Hash-chained receipts ([ADR 0010](docs/decisions/0010-hash-chained-receipts.md)) | A plain log | An edit anywhere becomes visible |
| One Next.js app, sessions in memory (ADR 0004 and 0007, amendments) | NestJS plus PostgreSQL for the demo | Fastest path to real per-session isolation; the cost is stated |

The dated record of each decision and what it cost is in [FRICTIONAL.md](FRICTIONAL.md).

**Status (2026-12-20):** the engine, review graph, demo chatbot, receipt ledger, website (both roles, staff approval,
your own company data) and evaluation are built and tested. Not built yet: the SDK, CLI, live staff channel, saved
workspaces and policy-document upload (see the website's "planned" section). Main limitation: false alarms on correct
replies are above target.

Working log: [FRICTIONAL.md](FRICTIONAL.md) · Predictions: [PREDICTIONS.md](PREDICTIONS.md) · Run log:
[RUN_LOG.md](RUN_LOG.md) · Honest run: [HONEST_RUN.md](HONEST_RUN.md) · Case study: [CASE_STUDY.md](CASE_STUDY.md) ·
Design documents: [docs/](docs/) · Agent recipe and card: [recipes/](recipes/)

[^ep]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof
[^code]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof_right_code
[^fa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof
[^farate]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof/rate
[^alone]: source: reports/eval/results.json#/p10_mistakes_stopped/chatbot_alone
[^kw]: source: reports/eval/results.json#/p10_mistakes_stopped/keyword_checker
[^kwfa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/keyword_checker
[^onlyep]: source: reports/eval/disagreements.json#/planted_mistakes/only_evalproof_flags
[^onlykw]: source: reports/eval/disagreements.json#/planted_mistakes/only_keyword_flags
[^neither]: source: reports/eval/disagreements.json#/planted_mistakes/neither_flags
[^onlyepfa]: source: reports/eval/disagreements.json#/correct_replies/only_evalproof_flags
[^onlykwfa]: source: reports/eval/disagreements.json#/correct_replies/only_keyword_flags
[^gw]: source: reports/eval/results.json#/ep5_gateway/blocked_when_changed_expired_used_or_missing
[^gwok]: source: reports/eval/results.json#/ep5_gateway/wrongly_blocked_exact_match
[^rep]: source: reports/eval/results.json#/p11_identical_across_repeats/repeats
[^calls]: source: reports/eval/results.json#/p12_model_calls_in_decision
[^ui]: source: reports/demo_bot/website-ui-e2e.json#/passed

## Install

Requirements: Node 24 (see `.nvmrc`), pnpm 9 (run through `npx`, no global install needed), Python 3.12 with
[uv](https://docs.astral.sh/uv/), Docker, and gitleaks (for the ethics gate).

```bash
git clone <this repository> && cd EvalProof_Truth_Control_Platform_for_AI_Agents
npx pnpm@9.15.9 install --frozen-lockfile   # TypeScript dependencies, exactly as locked
uv sync --locked                            # Python dependencies into .venv, exactly as locked
docker compose up -d                        # optional: local Postgres (port 5433) for the db package tests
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
| `npx pnpm@9.15.9 --filter @evalproof/web dev` | The website: home, live demo (choose Customer or Staff), guided tour, receipt verifier | Yes for the chat: `claude -p` signed in | Yes for the chat |
| `cd src/agents && EVALPROOF_BENCH=1 npx vitest run` | The benchmark: every template in every phrasing, 3 repeats; writes `reports/eval/benchmark-raw.json` | No | No |
| `uv run python -m scripts.evaluate_benchmark` | Scores the benchmark with Wilson intervals; writes `reports/eval/results.json` | No | No |
| `uv run python -m scripts.compare_checkers` | Where EvalProof and the keyword checker disagree; writes `reports/eval/disagreements.json` | No | No |
| `uv run pytest` | Python tests (statistics, run log, number check, ethics gate) | No | No |
| `uv run python -m scripts.gates.ethics_gate` | Privacy and honesty gate; appends to `RUN_LOG.md` | No | No |
| `uv run python -m scripts.plan_sample_size` | Checks that each planned case count can test its prediction; writes `reports/sanity/sample_size.json` | No | No |
| `uv run python -m scripts.inspect_tau2_results --tau2-root <clone>` | Counts from the pinned τ²-bench release (clone steps in the script's header); writes `reports/sanity/tau2_results.json` | No | Only for the clone |
| `uv run --project <clone> --frozen python -I scripts/harness/tau2_policy_mismatch.py --tau2-root <clone> --variant lenient` (or `strict`) | P1: runs the real τ²-bench retail tools with the published or the strict status check (setup in the script's header); writes `reports/harness/p1-<variant>.json` | No | Only for the clone and its packages |

No step in the submitted code or the local run needs an API key: the agents and the chatbot use `claude -p` with the
signed-in account. **Disclosure:** the live deployed app alone reaches Claude through the Anthropic API with a key the
author pays for, held only in Vercel's settings (ADR 0006, amendment 2). It is never in the repository or its history.

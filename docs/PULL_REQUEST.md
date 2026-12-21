# Pull request: EvalProof, truth control for a customer-service chatbot

**Branch:** `contrib/vemana-a-truth-engine` → `main`

## The gap it closes

Customer-service chatbots can now look up orders and request refunds, and they sometimes say things the company's own
records contradict: a refund that never ran, an old return window, a delivery date from a stale cache, a promise no one
approved. Nothing checks those statements against the records before the customer reads them, and actions are often
checked only after the money has moved. This pull request adds a layer that sits between the chatbot and the customer
and checks every reply and action first.

## What is in it

| Package | What it does |
|---|---|
| `src/engine` | Deterministic checks for the ten mistake types EP-1 to EP-10, and the consent gateway |
| `src/agents` | The LangGraph review graph and action graph, the conversation runner, staff-side agents, tracing |
| `src/ledger` | Hash-chained receipts and an independent verifier |
| `src/demo_bot` | The chatbot under review (Claude Haiku), with variants and fault switches |
| `src/web` | The website: customer chat, staff console, guided tour, receipt verifier, own-company data |
| `src/shared`, `src/db` | Shared schemas; the PostgreSQL schema and scoped queries (not yet used by the website) |
| `scripts/` | Benchmark scoring, checker comparison, the ethics gate, the number-provenance check |

## How it was validated

- Benchmark with known answers, first run, no tuning after it: EvalProof stopped 200/210[^ep] planted mistakes,
  against 160/210[^kw] for a keyword checker and 0/210[^alone] for the chatbot alone.
- False alarms on correct replies: 20/150[^fa], above the target set in advance (not met, and stated).
- Where the two checkers disagree: EvalProof alone caught 50[^onlyep], the keyword checker alone 10[^onlykw], neither
  0[^neither].
- Consent gateway: 48/48[^gw] changed, expired, reused or missing consents blocked.
- A full check through the website with real models passed 22[^e2ep] of 22[^e2et] steps.
- Full record: `HONEST_RUN.md`, `VERIFICATION.md`, `reports/`.

## Chapters it draws on (The Reallocation Engine)

- Ch 16, The Build and the Honest Run: the verified-data contract (every number traces to a record) and the honest
  run with a break attempt.
- Ch 11: phase gates, each with a failure path (the ethics gate and the recipe's gates stop the run).
- Ch 4 and Ch 14: the AI instructions file and the human card kept together, drift as a named failure mode, and
  provenance on every finding.
- Ch 3: calibrated verbs in the documents.

## Verified versus inferred

| Kind | Examples | Where |
|---|---|---|
| Script output from records | Verdicts, benchmark rates, gateway counts | `src/engine`, `reports/eval/` |
| Local evidence | Live runs with real models | `reports/agents/`, `reports/demo_bot/` |
| Model inference | Claim readings, correction notes, ticket summaries; never verdicts | `src/agents` |
| Author input | Sample data, targets, the mistake catalogue | `src/demo_bot/src/northwind.ts`, `PREDICTIONS.md` |
| Missing | Accuracy on natural conversations | stated in `README.md` |

The full table is in `ATTESTATION.md`.

## The one limitation it cannot verify

Whether the company's records are themselves right: if the order system holds a wrong date, a chatbot repeating it
passes. The main known weakness, measured, is the false-alarm rate on correct replies.

## Checks run before pushing

- `npx pnpm@9.15.9 verify`, `uv run pytest`, `uv run python -m scripts.gates.ethics_gate` (PASS),
  `uv run python -m scripts.gates.check_numbers`.
- Disclosed exception: on the live site only, the agents and chatbot reach Claude through the Anthropic API with a key
  held in the host's settings (ADR 0006, amendment 2). The key is never in the repository; everything else, including
  the tests and any local run, uses `claude -p` with no key.

## How to review

Start with `README.md` (the four parts), then `HONEST_RUN.md` and `ATTESTATION.md`. Run the commands in `README.md` →
"How to run it". The website's guided tour (`/tour`) shows the flow in two minutes without a model.

[^ep]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof
[^code]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof_right_code
[^fa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof
[^farate]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof/rate
[^kw]: source: reports/eval/results.json#/p10_mistakes_stopped/keyword_checker
[^kwfa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/keyword_checker
[^alone]: source: reports/eval/results.json#/p10_mistakes_stopped/chatbot_alone
[^gw]: source: reports/eval/results.json#/ep5_gateway/blocked_when_changed_expired_used_or_missing
[^gwok]: source: reports/eval/results.json#/ep5_gateway/wrongly_blocked_exact_match
[^rep]: source: reports/eval/results.json#/p11_identical_across_repeats/repeats
[^calls]: source: reports/eval/results.json#/p12_model_calls_in_decision
[^onlyep]: source: reports/eval/disagreements.json#/planted_mistakes/only_evalproof_flags
[^onlykw]: source: reports/eval/disagreements.json#/planted_mistakes/only_keyword_flags
[^neither]: source: reports/eval/disagreements.json#/planted_mistakes/neither_flags
[^e2ep]: source: reports/demo_bot/website-ui-e2e.json#/passed
[^e2et]: source: reports/demo_bot/website-ui-e2e.json#/total

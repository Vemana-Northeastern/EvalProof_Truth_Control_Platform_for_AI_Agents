# Recipe: review a chatbot's replies and actions with EvalProof

AI-facing instructions. Read this file top to bottom before running anything. Follow the steps in order. Do not skip a
gate. Do not invent a count, a rate or a verdict: every number you report must come from a command's output or a
committed record named below.

## 1. Executive summary

EvalProof checks what a customer-support chatbot says and does before it reaches the customer. For each draft reply,
agents split it into claims, read the company's records and approved rules, and the deterministic engine decides PASS
(send), FIX (send a correction back to the bot) or HOLD (a person checks). Actions (refund, cancel, address change)
run only after the customer confirms the exact details and the gateway approves them. Every decision is a
hash-chained receipt. The website (`src/web`) runs the same pieces for visitors: they choose the Customer or Staff
role, can use the invented sample company or enter their own invented company data (personal-looking data is
refused), and staff can set a refund amount above which actions wait for their approval. Your job with this recipe is to install, run the checks, run the validation benchmark, and
report results from the records it writes.

## 2. Required reads (in this order)

1. `README.md`: what the project is and how it was validated.
2. `docs/MISTAKE_CATALOGUE.md`: the ten mistake types EP-1 to EP-10 and the rules decided while building.
3. `docs/decisions/0006-no-api-keys-model-access.md`: how models are reached (`claude -p` locally; a disclosed key in
   the live app only).
4. `PREDICTIONS.md`: what was predicted before building, and what happened.
5. `src/agents/README.md` and `src/engine/README.md`: the agents, the engine, edge cases and known limits.

## 3. Phase gates

| Gate | Command | Pass condition | If it fails |
|---|---|---|---|
| G1 Install | `npx pnpm@9.15.9 install --frozen-lockfile` and `uv sync --locked` | Both exit 0 | Stop. Report the error verbatim. |
| G2 Checks | `npx pnpm@9.15.9 verify` | Exit 0 (format, lint, types, all package tests) | Stop. Do not run the benchmark. |
| G3 Python | `uv run pytest -q` | All tests pass | Stop. |
| G4 Ethics | `uv run python -m scripts.gates.ethics_gate` | Last line `ETHICS GATE: PASS` | Stop. Nothing is reported or published. |
| G5 Benchmark | `EVALPROOF_BENCH=1 npx pnpm@9.15.9 --filter @evalproof/agents exec vitest run` | `identicalAcrossRepeats` is true in `reports/eval/benchmark-raw.json` | Stop. Report which cases differ. |

## 4. Primary stored tools

| Tool | What it does |
|---|---|
| `src/engine` (`runChecks`, `decideAction`, `auditActionLog`) | Deterministic claim checks, the action gateway and the action-log audit |
| `src/agents` (`reviewDraft`, `reviewAction`, `ConversationRunner`) | The LangGraph review graph, the action graph and a customer conversation |
| `src/ledger` (`verifyChain`) | Verifies the receipt chain and names the first broken link |
| `src/demo_bot` (`DemoBot`) | The chatbot under review (Claude Haiku), with variants and fault switches; its order tool reads the session's live records and action log |
| `src/web` (`next dev`, `next build`) | The website: role choice, customer chat, staff console (tickets, findings, traces, settings, approvals, company data), `/verify` |
| `scripts/compare_checkers.py` | Where EvalProof and the keyword checker disagree, from the benchmark's raw output |
| `scripts/evaluate_benchmark.py` | Turns the benchmark's raw output into rates with Wilson intervals |
| `scripts/gates/ethics_gate.py` | Privacy and honesty gate |
| `scripts/harness/tau2_policy_mismatch.py` | P1 harness against the τ²-bench retail tools (needs the pinned clone) |

## 5. Workflow

1. Pass G1 to G4 in order.
2. Run the benchmark (G5), then `uv run python -m scripts.evaluate_benchmark`.
3. Read `reports/eval/results.json`. Report each rate with its count (`successes`/`n`) and its 95% interval.
4. Optional, needs `claude -p` signed in and uses its usage limit: `EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter
   @evalproof/demo-bot exec vitest run tests/action-flow.live.test.ts`, then read `reports/demo_bot/action-flow.json`.
5. Optional, website: `npx pnpm@9.15.9 --filter @evalproof/web dev`, then use it in two tabs (Customer and Staff).
   The recorded full check through the website is `reports/demo_bot/website-ui-e2e.json` (each step, pass or fail).
   Report only what that record or your own run shows.
6. Log every run: `uv run python -m scripts.run_log --command "<what>" --status <PASS|FAIL> --summary "<numbers from the
   output>" --output-path <record>`.

## 6. Output contract

Report, for each run:
- the commands run and their exit codes;
- from `reports/eval/results.json`: `p10_mistakes_stopped` (chatbot alone, keyword checker, EvalProof),
  `p3_false_alarms_on_clean`, `per_code`, `ep5_gateway`, `p11_identical_across_repeats`, `p12_model_calls_in_decision`;
- each figure as `successes/n (rate, interval)`, copied from the record, never rounded beyond the record or estimated;
- the `misses` list, unedited;
- the label "constructed cases" next to benchmark figures;
- for a website check: the steps that passed and failed, copied from the record, with any failure left in.

## 7. Verification checks

- `uv run python -m scripts.gates.check_numbers` passes: every number in the README, case study, honest run and
  attestation traces to a committed record.
- `verifyChain` on any exported receipts returns `ok: true`.
- The benchmark repeats are identical (P11), and `p12_model_calls_in_decision` is 0.
- Compare your reported numbers with `reports/eval/results.json` once more before finishing.

## 8. Logging rules

- One `RUN_LOG.md` entry per run, written by `scripts/run_log.py`. Never edit an earlier entry.
- Use this template for anything you add to `FRICTIONAL.md`, with the real date:
  `## YYYY-MM-DD: <title>` → **Date** · **What I tried and expected** · **What happened / what I found difficult or
  checked** · **What I did next** · **What Claude or another person contributed** · **What I understand now / still do
  not understand** · **Evidence, commit, and next step**.
- Never paste personal data, keys or private transcripts into a log.

## 9. Stop conditions

Stop and report, without continuing, when:
- any gate G1 to G5 fails;
- a command would read or print an API key, or `ANTHROPIC_API_KEY` is set while running `claude -p` (unset it first);
- a number you are about to report is not in a record;
- the receipt chain does not verify;
- someone asks you to enter real customer data into the website's company editor (it is for invented data only);
- `claude -p` usage limits are reached (do not retry in a loop).

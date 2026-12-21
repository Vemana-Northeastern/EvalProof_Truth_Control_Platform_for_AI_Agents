# Verification

| | |
|---|---|
| **Date** | 2026-12-20 |
| **Scope** | The EvalProof repository on branch `contrib/vemana-a-truth-engine` |

## 1. Candidate / content identifier

- Repository: EvalProof: Truth Control Platform for AI Agents (this repository).
- Branch: `contrib/vemana-a-truth-engine`; pull request into `main` (description in `docs/PULL_REQUEST.md`).
- Commit verified: `e4e0a20` (run `git rev-parse --short HEAD` for the final one; the submission names the final hash).

## 2. Input sources / fixtures / simulation

- The sample company, its customers, orders and policy are invented: `src/demo_bot/src/northwind.ts`. Visitors can
  also enter their own invented company data on the website; personal-looking data is refused (`src/web/lib/company.ts`).
- The benchmark: reply templates with one planted mistake each, plus correct replies, each in ten phrasings, written by
  the author (`src/agents/tests/benchmark.bench.ts`). Run output: `reports/eval/benchmark-raw.json`.
- Recorded model replies replay model steps in tests, so no test needs a model (`src/agents/src/models/recorded.ts`).
- Live runs with real Claude models (`claude -p`): `reports/agents/*.json`, `reports/demo_bot/*.json`.
- The τ²-bench retail tools, from a pinned clone, for prediction P1 only (`scripts/harness/tau2_policy_mismatch.py`).

## 3. Environment and exact commands

Node 24, pnpm 9.15.9 (through `npx`), Python 3.11 or 3.12 with uv, gitleaks.

```bash
npx pnpm@9.15.9 install --frozen-lockfile && uv sync --locked
npx pnpm@9.15.9 verify                                         # format, lint, types, every package's tests
uv run pytest -q                                               # Python tests
cd src/agents && EVALPROOF_BENCH=1 npx vitest run && cd ../..  # the benchmark, 3 repeats
uv run python -m scripts.evaluate_benchmark                    # reports/eval/results.json
uv run python -m scripts.compare_checkers                      # reports/eval/disagreements.json
uv run python -m scripts.gates.ethics_gate                     # privacy and honesty gate
npx pnpm@9.15.9 --filter @evalproof/web dev                    # the website (chat needs `claude` signed in)
```

## 4. Acceptance criteria (fixed before checking)

- The targets written in `PREDICTIONS.md` before each run (for example the false-alarm target in P3).
- Every package's tests pass; the ethics gate ends in `ETHICS GATE: PASS`; `scripts/gates/check_numbers.py` passes.
- The benchmark is identical across repeats and no model call takes part in a decision.

## 5. Expected result

Planted mistakes stopped before the customer, correct replies sent with a checked badge, actions run only after the
exact confirmation, and every decision written to a receipt chain that verifies.

## 6. Observed result

- Planted mistakes stopped: 200/210[^ep]; exact code named in 170/210[^code]. Chatbot alone: 0/210[^alone]. Keyword
  checker: 160/210[^kw].
- False alarms on correct replies: 20/150[^fa], 13.3%[^farate], above the target set in advance (P3 did not hold).
  Keyword checker: 10/150[^kwfa].
- Where the checkers disagree: EvalProof alone caught 50[^onlyep] planted mistakes, the keyword checker alone
  10[^onlykw], neither 0[^neither].
- Consent gateway: 48/48[^gw] changed, expired, reused or missing consents blocked; 0/6[^gwok] exact matches wrongly
  blocked.
- Identical across 3[^rep] repeats; 0[^calls] model calls in any decision.
- Full website check through the user interface, real models, customer and staff tabs on one session: 22[^e2ep] of
  22[^e2et] steps passed (`reports/demo_bot/website-ui-e2e.json`).

## 7. Checks that failed, and the revision

- Live runs found faults the benchmark did not: an order date checked against the ship date, an example order number
  held as unchecked, a greeting's "today" read as a date, a polite refusal held as a privacy leak, a negated refund
  passing, a fault switch that never fired.
- The first full website check failed several steps. Real faults among them: the bot later denied a refund that had
  run (the result was not kept in the conversation history, and its order tool read a fixed copy of the data);
  statements about the bot's own limits were read as denials and promises; the staff approval step could not be
  shown with the sample order; the trace viewer opened empty. Other failures were the check's own mistakes (it never
  pressed Save on the settings).
- Each fault was fixed with a test; the benchmark was re-run after each engine change (`reports/eval/results-run2.json`
  to `results-run5.json`) and came out the same as run 1 apart from its timestamp. Details: `FRICTIONAL.md`.

## 8. Shared assumptions / common errors

- The company's records and approved rules are taken as true.
- The chatbot and the agents are both Claude models, so they may share blind spots; the deterministic checks do not.
- The benchmark was written by the author after the engine, so it is a ceiling, not a forecast for real traffic.

## 9. Remaining limits

- False alarms on correct replies are above target.
- Accuracy on natural (not constructed) conversations is not measured.
- Website sessions live in server memory and end when the server restarts.
- Model wording varies between runs; one clean website check is evidence, not a guarantee.

## 10. Reviewer or automated checker

- Automated: `scripts/gates/ethics_gate.py` (privacy and honesty), `scripts/gates/check_numbers.py`, Vitest and
  pytest suites, the Frictional audit (`reports/frictional/`).
- Human: the author reviewed and approved each step; the attestation (`ATTESTATION.md`) is signed by the author, not by
  an AI.

## 11. Handoff / owner

The author owns the repository, its decisions and its results. Questions and issues: the repository's issue tracker.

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

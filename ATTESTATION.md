# Attestation

| | |
|---|---|
| **Date** | 2026-12-20 |
| **Scope** | Every statement of fact in README.md, HONEST_RUN.md, CASE_STUDY.md and the website's home page |
| **Signature** | Section 4, by the author only (never by an AI) |

This page says, for each kind of statement in the project, what it rests on and what checks it. The seven kinds are:
**record** (a stored data row), **script-output** (produced by a committed script from committed inputs),
**local-evidence** (a saved run on this machine, committed), **external-source** (someone else's published work),
**model-inference** (written by a model), **your-input** (the author's own choice or judgment), and **missing** (not
known).

## 1. Statements, by kind

| Statement | Kind | What it rests on | What checks it | What does not |
|---|---|---|---|---|
| Benchmark results (mistakes stopped, false alarms, per-code counts, gateway counts, repeats) | script-output | `reports/eval/benchmark-raw.json` scored by `scripts/evaluate_benchmark.py` into `reports/eval/results.json` | `scripts/gates/check_numbers.py` requires a source footnote on every result number; the website reads the same file when built | Whether the constructed cases resemble real traffic |
| Where EvalProof and the keyword checker disagree | script-output | `scripts/compare_checkers.py` over the same raw run, `reports/eval/disagreements.json` | Its unit test (`tests/python/test_compare_checkers.py`) | — |
| Each verdict (PASS, FIX, HOLD) and each finding | record + script-output | The sample company's records, action log and approved rules, compared by `src/engine` | Engine unit and property tests; the decision path makes no model call (`p12_model_calls_in_decision`[^calls]) | Whether the records themselves are right |
| Benchmark re-runs after fixes changed nothing | script-output | `reports/eval/results-run2.json`, `results-run3.json` and later runs beside run 1 | `RUN_LOG.md` entries with file hashes | — |
| Live behaviour of the chatbot and agents (findings, timings, the faults found) | local-evidence | `reports/demo_bot/*.json`, `reports/agents/*.json`, written by the live tests | The live test files that wrote them; `FRICTIONAL.md` entries | That the same model gives the same words next time |
| Receipts are hash-chained and an edit is detected | script-output | `src/ledger` and its verifier | Property tests that edit, remove and reorder receipts; the `/verify` page recomputes in the browser | Deleting the whole chain is not prevented |
| No secret, personal email or key read in the code (two disclosed live-app exceptions) | script-output | `scripts/gates/ethics_gate.py` with gitleaks over files and history | The gate output below | Secrets in places outside the repository |
| τ²-bench policy-mismatch counts (prediction P1) | external-source + script-output | The pinned τ²-bench release, run by `scripts/harness/tau2_policy_mismatch.py` into `reports/harness/` | The script and its recorded output | τ²-bench's own published numbers are not used as ours |
| Agent texts: claim readings, correction notes, ticket summaries, staff reports | model-inference | Claude Haiku, Sonnet or Opus through `claude -p` (live site: the API) | Guards: exact-quote check, figures-unchanged check, numbers only from findings; never used for a verdict | Their wording quality, which is not measured |
| The sample company, its customers, orders and policy | your-input | Written by the author for the demo (`src/demo_bot/src/northwind.ts`) | — | It is invented and labelled as such everywhere |
| Targets and confidence in the predictions; which mistakes to plant; what counts as a mistake | your-input | `PREDICTIONS.md`, written before the runs; `docs/MISTAKE_CATALOGUE.md` | The after-run sections, appended and never rewritten | — |
| Accuracy on natural (not constructed) conversations | missing | — | — | Not measured; the website and README say so |
| Whether staff find the tickets useful | missing | — | — | No user study was done |

## 2. What this does not claim

- That EvalProof is right about anything the records or approved rules do not cover.
- That the benchmark rates hold for real customer traffic: the cases were written by the author after the engine.
- That the false-alarm rate is acceptable: it is above the target set in advance.
- That the live site's sessions survive a restart: they are kept in memory.

## 3. Ethics gate output

The release gate, run after signing (`uv run python -m scripts.gates.ethics_gate --release`):

```
EvalProof ethics gate
commit: 57f7650+dirty

[   PASS] P1 Secret scan of files
[   PASS] P2 Secret scan of git history
[   PASS] P3 No tracked file matches .gitignore
[   PASS] P4 No personal email addresses
[   PASS] P5 No code reads an API-key variable
          - src/agents/src/models/anthropic-api.ts:100: documented exception (live app only)
          - src/demo_bot/src/anthropic-chat.ts:125: documented exception (live app only)
[   PASS] P6 Commit emails are noreply
[   PASS] H1 Numbers trace to records
[   PASS] H2 No unfinished placeholders
[   PASS] H3 No overclaiming phrases
[   PASS] H4 Attestation signed by a person

ETHICS GATE: PASS
```

## 4. Signature

I have read this attestation and the documents it covers, and I confirm that the statements and their kinds are
accurate to the best of my knowledge.

Signed by: Vemana Anil Kumar

[^calls]: source: reports/eval/results.json#/p12_model_calls_in_decision

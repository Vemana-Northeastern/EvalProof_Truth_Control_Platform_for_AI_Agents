# Card: EvalProof review

Human-facing summary of `recipes/evalproof-review.recipe.md`. The two files are updated in the same commit.

## Purpose

Stop a customer-support chatbot's false statements and unauthorised actions before a customer sees them, and keep a
tamper-evident record of every decision.

## What it can verify

- Statements a record or an approved rule can settle: order status and dates, charged amounts, refund method and
  timing, return windows, days left, refundable amounts.
- Whether a claimed action really ran (the action log), and whether a failure was reported honestly.
- Whether an action matches exactly what the customer confirmed (consent bound to a hash of the details).
- Whether personal data or account details were revealed to the wrong person or before identity was checked.

## What it cannot verify

- Anything no record or approved rule covers: opinions, tone, product advice. These are labelled "can't verify",
  never "true".
- Phrasings neither the rules nor the model extractor read as a claim. A sentence with figures nothing covers is held,
  but a figure-free false statement can pass.
- Whether a company's records or rules are themselves correct.

## Dependencies

Node 24, pnpm 9 (through `npx`), Python 3.12 with uv, Docker (local database), gitleaks (ethics gate). For model runs:
Claude Code with `claude -p` signed in (no API key). Tests and the benchmark need no model.

## Annotated commands

```bash
npx pnpm@9.15.9 install --frozen-lockfile        # exact TypeScript dependencies
uv sync --locked                                 # exact Python dependencies
npx pnpm@9.15.9 verify                           # format, lint, types, every package's tests (no model)
uv run python -m scripts.gates.ethics_gate       # privacy and honesty gate; must end in PASS
EVALPROOF_BENCH=1 npx pnpm@9.15.9 --filter @evalproof/agents exec vitest run   # benchmark, 3 repeats
uv run python -m scripts.evaluate_benchmark      # rates and Wilson intervals into reports/eval/results.json
```

## What it produces

- `reports/eval/benchmark-raw.json` and `reports/eval/results.json`: the validation record.
- `RUN_LOG.md` entries for each run; receipts verifiable with `verifyChain`; traces per agent step and bot call.

## Failure modes

1. **Drift.** The company's policy or records change, but the approved rules are not updated. EvalProof then enforces
   the old rule and marks the bot's correct new statement as EP-4. Guard: rules are versioned, and a new policy
   document goes through the Policy Interpreter and a person's approval.
2. **Contract violation.** A model step returns output outside its contract (a quote not in the draft, a changed
   figure, an invented amount, a field the schema does not allow). The code guard discards it and the step falls back
   to its deterministic path. If a guard were missing, model output could become evidence, which ADR 0002 forbids.
3. **Missed phrasing.** A false statement worded in a way neither extractor reads as a claim passes. Measured: the
   benchmark missed "Your refund has gone through." after a failed refund.
4. **False alarms.** A correct reply is held or sent back. Measured on the benchmark: a harmless sentence naming an
   order, and a negated status, were flagged. False alarms cost staff time and customer wait.
5. **Missing evidence.** A record or the action log cannot be read. The review is held as incomplete rather than
   passed, which is safe but adds staff work.
6. **Same-family blind spots.** The chatbot and the agents are both Claude models; a mistake both tend to make could
   go unnoticed by the model steps. The deterministic checks do not share this weakness.

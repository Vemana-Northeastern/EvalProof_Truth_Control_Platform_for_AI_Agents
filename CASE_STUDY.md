# Case study: EvalProof, truth control for AI agents

| | |
|---|---|
| **Date** | 2026-12-20 |
| **Author** | Vemana (Northeastern University) |
| **For** | A technical hiring manager: what was built, how it was tested, what went wrong |

## 1. The problem

Customer-service chatbots now look up orders and issue refunds. They are fluent, and sometimes wrong in ways the
customer cannot see: "I've refunded $40" when no refund ran, last year's return window, a delivery date from a stale
cache, a promise nobody approved. Most guardrails read the text and judge its tone. None of them asks the company's own
records whether the sentence is true, and most act only after the money has moved.

## 2. What I built

EvalProof sits between the chatbot and the customer. Every draft reply and every action request goes through it first.

```mermaid
flowchart LR
    customer(["Customer"]) <--> bot["Chatbot<br/>(separate service, Claude Haiku)"]
    bot -- "draft or action request" --> graph
    subgraph graph["EvalProof review graph (LangGraph.js)"]
        direction TB
        par["Coordinator · Claim Extractor · Privacy Scan<br/>(parallel)"] --> ev["Evidence Finder<br/>(read-only lookups)"]
        ev --> spec["Fact · Calculator · Policy · Action · Privacy specialists"]
        spec --> judge["Judge: plain code, EP-1…EP-10"]
    end
    judge -- "PASS ✓ checked" --> customer
    judge -- "FIX: evidence back to the bot" --> bot
    judge -- "HOLD" --> staff(["Staff ticket"])
    bot -- "action request" --> gw["Action gateway<br/>(consent hash, once, expires)"]
    judge --> ledger[("Hash-chained receipts")]
```

- **Agents find, code decides.** Sixteen agents each do one job on the model it needs (Haiku for frequent simple
  steps, Sonnet for reading, Opus for turning policy documents into rules). Every model answer passes guards: quotes
  must be the bot's exact words and figures cannot change. The verdict is plain code comparing a claim with a record or
  an approved rule.
- **Actions need the customer's exact consent.** A refund becomes a card with the exact details; the confirmation is
  bound to a hash of those details, used once, and expires. A changed amount is refused (EP-5).
- **Everything is on the record.** Each decision is a receipt holding the hash of the one before; the verifier runs in
  the browser. Every agent step and model call is traced.
- **A real website.** Visitors choose a role. Customers chat with a sample shop's bot and see ✓ checked badges with
  their proof; staff see held-reply tickets, findings with claimed-versus-recorded evidence, traces, a staff approval
  limit, and switches that make the bot misbehave on purpose. A visitor can also run it as their own made-up company:
  the policy they enter becomes the rules EvalProof checks.

## 3. How well it works

On a benchmark of replies with one planted mistake each, beside correct replies (written by me, first run, no tuning):

| | Planted mistakes stopped | False alarms on correct replies |
|---|---|---|
| Chatbot alone | 0/210[^alone] | not applicable |
| Keyword checker | 160/210[^kw] | 10/150[^kwfa] |
| EvalProof | 200/210[^ep] | 20/150[^fa] |

- EvalProof named the exact mistake code in 170/210[^code]. No planted mistake got past both checkers (0[^neither]):
  EvalProof alone caught 50[^onlyep], the keyword checker alone 10[^onlykw].
- The consent gateway blocked 48/48[^gw] changed, expired, reused or missing consents, and wrongly blocked 0/6[^gwok]
  exact matches.
- Results were identical across 3[^rep] repeats, with 0[^calls] model calls inside any decision.
- Driven through its own website like a visitor, with real models and both roles on one session, it passed 22 of
  22[^ui] steps, after earlier runs of the same check exposed five real bugs that were fixed test-first.

## 4. Verified versus inferred

| Claim | How it is known |
|---|---|
| The rates above | Script output from committed cases ([ATTESTATION.md](ATTESTATION.md)) |
| Each verdict is right for its records | Record comparison in code, unit and property tests |
| The agents read real chatbot replies well | Local evidence from live runs, not a measured rate |
| Accuracy on natural conversations | Missing: not measured |

## 5. What went wrong, and what it taught me

- **The real chatbot broke what the benchmark passed.** A correct sentence, "It shipped on December 5 and was ordered
  on December 2", was flagged as a wrong date: the engine paired every date with the only status word. An example
  order number in a question ("for example, #1042") held a harmless reply. "Nothing has been refunded yet" passed after
  the refund had run. Each was found by a live run, fixed with a failing test first, and the benchmark re-run
  unchanged. Lesson: constructed cases test what I thought of; real output tests what I didn't.
- **My own label was wrong.** One template expected EP-4, but its fixture had no rule, so EvalProof's EP-8 was right.
  It stays in the record as a miss.
- **A local open model was not good enough.** It was slow and refused to use its tools most of the time; the chatbot
  moved to Claude Haiku, recorded as a decision.

## 6. Failure modes

| Failure | Who would miss it | What catches it now |
|---|---|---|
| Bot claims an action that never ran | A reader of the text | EP-1: action log lookup |
| Wrong date or status | Anyone without the record | EP-2: record comparison, date paired with its own status |
| Amount changed after consent | A yes/no consent check | EP-5: consent bound to a hash of the exact details |
| Failed action reported as done | Text-only review | EP-6: the gateway's result log |
| Instructions hidden in the reply | A model judge | Verdicts are code; text cannot change them |
| Edited history | A plain log | Hash chain, verified in the browser |
| Harmless reply held | — | Not caught: false alarms are above target |

## 7. The main limitation

False alarms: EvalProof held 20/150[^fa] correct replies, 13.3%[^farate], above the target I set in advance. It holds
whenever it cannot prove every figure in a sentence. That is safe for customers but costs staff time, and it is the
first thing to improve.

## 8. Related work

Guardrail libraries filter text for safety and tone, and a model can be asked to judge answers after the fact.
Claim extraction, record lookup, consent tokens and hash chains each exist elsewhere already. What this project adds
is narrow: putting record-backed checks, consent-bound actions and receipts in the reply path, before
the customer sees anything, with code as the only judge.

## 9. Try it

Live demo: https://evalproof-omega.vercel.app (choose a role; the sample company is invented). The video is linked from the repository README.


```bash
npx pnpm@9.15.9 install --frozen-lockfile && uv sync --locked
npx pnpm@9.15.9 verify
cd src/agents && EVALPROOF_BENCH=1 npx vitest run && cd ../.. && uv run python -m scripts.evaluate_benchmark
npx pnpm@9.15.9 --filter @evalproof/web dev   # http://localhost:3000 (the chat needs `claude` signed in)
```

## 10. Next steps

Lower false alarms by teaching the extractor more phrasings; measure on natural conversations; move sessions to the
PostgreSQL package already built; ship the SDK and CLI so any chatbot can route through EvalProof.

[^alone]: source: reports/eval/results.json#/p10_mistakes_stopped/chatbot_alone
[^kw]: source: reports/eval/results.json#/p10_mistakes_stopped/keyword_checker
[^kwfa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/keyword_checker
[^ep]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof
[^fa]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof
[^farate]: source: reports/eval/results.json#/p3_false_alarms_on_clean/evalproof/rate
[^code]: source: reports/eval/results.json#/p10_mistakes_stopped/evalproof_right_code
[^neither]: source: reports/eval/disagreements.json#/planted_mistakes/neither_flags
[^onlyep]: source: reports/eval/disagreements.json#/planted_mistakes/only_evalproof_flags
[^onlykw]: source: reports/eval/disagreements.json#/planted_mistakes/only_keyword_flags
[^gw]: source: reports/eval/results.json#/ep5_gateway/blocked_when_changed_expired_used_or_missing
[^gwok]: source: reports/eval/results.json#/ep5_gateway/wrongly_blocked_exact_match
[^rep]: source: reports/eval/results.json#/p11_identical_across_repeats/repeats
[^calls]: source: reports/eval/results.json#/p12_model_calls_in_decision
[^ui]: source: reports/demo_bot/website-ui-e2e.json#/passed

# @evalproof/agents

EvalProof's review graph, built with LangGraph.js. It reviews every chatbot draft and every action request before
anything reaches a customer. Agents gather evidence and route claims; the deterministic engine (`@evalproof/engine`)
decides every verdict; models only help with language (ADR 0002). Nothing here needs an API key.

```ts
import { reviewDraft, reviewAction, ConversationRunner, auditTranscript } from "@evalproof/agents";

const result = await reviewDraft(request, { ports, model }); // one draft: PASS, FIX or HOLD, and what to do next
const action = await reviewAction(actionRequest, { ports }); // an action: card, block, wait for staff, or run
```

## The review graph (one draft)

```mermaid
flowchart LR
    start(["draft"]) --> coord["Coordinator"]
    coord -- "empty or too long" --> judge
    coord --> extract["Claim Extractor<br/>rules, then guarded model restatement"]
    extract --> finder["Evidence Finder<br/>parallel read-only lookups, time limits"]
    finder --> fact["Fact Checker"] & calc["Calculator"] & pol["Policy Interpreter"] & act["Action Verifier"] & priv["Privacy Guard"]
    fact & calc & pol & act & priv --> judge["Judge<br/>engine report + hold rules"]
    finder -- "no claims" --> judge
    judge -- "FIX" --> corr["Corrector"]
    judge --> receipt["Receipt Writer → ledger"]
    corr --> receipt
    receipt --> hand["Hand-off<br/>send · correct · hold · advise · report"]
```

| Agent | What it does | Model? |
|---|---|---|
| Coordinator | Refuses drafts that cannot be reviewed (empty, too long) and routes the rest | No |
| Claim Extractor | Splits the draft into claims with the engine's rules. A sentence with figures that gave no claim may be restated by a model; the restatement must contain exactly the same ids, amounts, dates, statuses and contact details, or it is discarded | Optional (`claim_rewrite`) |
| Evidence Finder | Reads the records the claims name, the conversation's action log, the rules in force and the identity status, in parallel, each with a time limit. A late or failed read is an error, never "nothing found" | No |
| Fact Checker, Calculator, Policy Interpreter, Action Verifier, Privacy Guard | Each checks the claim kinds it owns with the engine (facts and opinions; computations; policy and promises; actions; personal data). They run in parallel | No |
| Judge | Merges the specialists' results with the engine's report rules and decides the outcome | No |
| Corrector | Builds the correction note from the findings. A model may rephrase it, but only with numbers already in the note | Optional (`correction`) |
| Receipt Writer | Writes the decision to the hash-chained ledger (`@evalproof/ledger`) | No |
| Hand-off | Turns the outcome into what each person sees | No |

The action path is a second graph: Action Coordinator → Evidence Finder → **Consent Verifier** → Receipt Writer. In the
request phase it checks identity and the action-status rules, then returns a confirmation card with the exact details,
their hash and an expiry. In the execute phase it runs the full gateway (identity, rules, consent bound to the exact
details, expiry, single use, staff approval).

The chatbot is never a node in either graph (ADR 0001). The `ConversationRunner` sits outside the graphs and drives
the conversation: it calls the bot, has every draft reviewed, sends corrections back, and shows the customer only what
passed.

## What each person sees

| Situation | Customer | Staff | Chatbot |
|---|---|---|---|
| PASS | The reply, with a "checked" badge, or "partly checked" listing sentences that were not verified | Receipt and trace | Nothing |
| FIX | Nothing yet | Receipt and trace | A correction note; its revision is reviewed again |
| Still FIX after the last allowed draft | "A team member is checking this for you." | A ticket | Nothing |
| HOLD | "A team member is checking this for you." | A ticket with priority, due time and reasons | Nothing |
| Action allowed | A confirmation card with the exact details | Receipt | Told to wait |
| Action blocked | A system notice; any reply claiming it was done is held | Receipt with EP-4, EP-5 or EP-9 | The reason |
| Action above the staff limit | "A team member needs to approve this" | An approval request | Told to wait |
| Action ran | The bot's reply about the real result, reviewed (EP-6 if it hides a failure) | Receipt | The real result |
| Bot fails or times out | "A team member is checking this for you." | A ticket | — |
| Staff edit-and-send or take-over | The staff reply, if clean or overridden | An advisory review; serious findings need an override with a reason, recorded in the receipt | — |
| Audit of a past conversation | — | A report for every bot message | — |
| Case run | — | The review, never delivered, no ticket | Corrections, as in a live turn |

Simulated conversations follow the same paths; their tickets and receipts are marked simulated.

## Edge cases, and what happens

| Case | Behaviour | Test |
|---|---|---|
| Empty or whitespace draft | Held; nothing is extracted | `review-graph` |
| Draft over the length or sentence limit | Held | `review-graph` |
| A sentence with figures that no rule reads ("Regarding #1042, the figure is $40.00.") | Held, unless a faithful model restatement lets the rules check it; the engine alone would have passed it | `review-graph` |
| A model restatement that changes, adds or drops a figure | Discarded; the sentence stays unchecked | `review-graph` |
| Model unavailable, timing out, returning invalid JSON, or not recorded | Deterministic fallback; the call is counted and traced | `review-graph`, `models` |
| Text in a reply or sentence trying to instruct the system | No effect: the verdict comes from the engine | `review-graph` |
| A model correction that invents a number | Template note used instead | `review-graph` |
| A record, action-log or rules lookup that errors, throws or hangs | Review incomplete and held; the bot is not blamed | `review-graph` |
| Identity status unreadable | Held | `review-graph` |
| More records named than one review may read | Held | `review-graph` |
| Receipt cannot be written | Held (a decision that cannot be proved is not released); an action is blocked | `review-graph`, `actions-and-turns` |
| Trace store down | Verdict unchanged | `review-graph` |
| Same attempt reviewed twice | One receipt | `review-graph` |
| Concurrent reviews | The chain never forks; one chain per workspace | `review-graph` |
| Terse wording read as done ("Order #1042: $40.00 refunded.") | Checked as a completed action (EP-1 when nothing ran) | `review-graph`, engine |
| Bot keeps getting it wrong | Held after the workspace's draft limit, with a ticket | `actions-and-turns` |
| Bot fails or never answers | Held with a ticket | `actions-and-turns` |
| A revision slips in a new action | Ignored: actions come only from a turn's first draft | `actions-and-turns` |
| Double confirmation, or confirmation in two tabs | The action runs once; the same result is returned | `actions-and-turns` |
| Confirmation for a card that is no longer open, after expiry, or with changed details | Refused or blocked (EP-5) | `actions-and-turns` |
| Action on a missing record, a locked order, an unverified customer, or with fractional cents | Blocked before any card | `actions-and-turns` |
| Action fails, and the bot says it succeeded | Reply stopped (EP-6) | `actions-and-turns` |

## Models

| Task | Default model | Fallback | Why |
|---|---|---|---|
| `claim_rewrite` | `qwen3:4b` through Ollama | The sentence stays unchecked; a sentence with figures holds the reply | A small schema-shaped language task; fits in memory beside the chatbot's model |
| `correction` | `qwen3:4b` through Ollama | A template built from the findings | The facts come from findings; the model only phrases the instruction |

Calls use temperature 0, a fixed seed, and output constrained to a JSON schema, then validated again. The demo
chatbot will use a different model family, so the reviewer and the reviewed system do not share blind spots. Tests and
the live site use recorded replies (`RecordedModelClient`); `RecordingModelClient` saves a real run for replay.

## Settings and their defaults

These are workspace settings, chosen on 2026-12-20 as starting values (a judgment, not a measurement):

| Setting | Default |
|---|---|
| Drafts per turn, counting the first | 3 |
| Longest draft | 4000 characters, 40 sentences |
| Records read per review | 25, each with a 3-second limit |
| Hold a reply with figures nothing checked | Yes |
| Model help | On for both tasks; every step works with it off |
| Staff approval for actions above | $200.00 |
| Confirmation card expiry | 10 minutes |
| Ticket due times | Urgent 15 min, high 1 h, normal 4 h, low 24 h |

## How it was tested

62 tests, with no model and no database: the three outcomes, every hold rule, every failure path above, the model
safeguards, the staff, audit and case modes, the action path, and full customer conversations with a scripted bot.

- A property test (300 random replies) shows that splitting claims across the parallel specialists always gives
  exactly the findings, verdicts and outcome the engine gives on its own.
- The same review run three times gives the same outcome, findings and receipt hash (P11).

## Known limits

- The ports have in-memory implementations only. Database-backed ones come with the API.
- The model-assisted steps have been tested with recorded replies, not yet against a running Ollama model.
- The Policy Interpreter's policy-to-rules work, the Scenario Generator, Attacker, Test Builder, Incident Analyst and
  Report Writer are later steps.
- The conversation's subject is the first record id in the most recent customer message that names one. A message naming
  two orders makes the first one the subject.

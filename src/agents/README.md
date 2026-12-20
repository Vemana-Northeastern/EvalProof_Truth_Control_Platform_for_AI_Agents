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

| Agent | What it does | Model (through `claude -p`) | What code checks before the model's work is used |
|---|---|---|---|
| Coordinator | Refuses drafts that cannot be reviewed (code); reads what the customer wants, the subject, and which checks are needed | Haiku | The subject must be an id the conversation contains; the model can add checks, never remove them |
| Claim Extractor | Splits the draft into claims, with the rule-based extractor alongside as a cross-check | Sonnet | Each quote must be the bot's exact words; on a disagreement about an action's timing the rule's claim stands, and the disagreement is counted |
| Evidence Finder | Reads records, the action log, the rules in force and the identity status, in parallel with time limits; for a verified customer, matches "my last order" to one of their records | Haiku | Only the customer's own record ids are accepted; all reads are code and read-only |
| Fact Checker | Maps unusual wording to a status | Haiku | The status comes from a fixed list; the engine compares it with the record |
| Calculator | Says which amounts were combined and how | Sonnet | Every amount must be in the sentence or the record; code does the arithmetic (EP-3) |
| Policy Interpreter (in a reply) | Restates a policy sentence in the rule's terms | Sonnet | No new figures; the engine compares the restatement with the approved rule |
| Action Verifier | Reads the timing of an action the rules left unclear | Haiku | The engine checks the action log |
| Privacy Guard | Finds names, street addresses and account numbers | Sonnet | The quote must be in the draft; a finding only when the records say it is someone else's (EP-7), or the customer's own before verification (EP-9); values are masked |
| Judge | Merges the specialists' results with the engine's report rules and decides the outcome | **None** | — |
| Corrector | Writes the correction note for the chatbot | Sonnet | Every number must already be in the template built from the findings |
| Receipt Writer | Writes the decision to the hash-chained ledger | None | — |
| Hand-off | Turns the outcome into what each person sees; writes the staff ticket summary | Haiku | The summary may only use numbers in the reasons |

Each model-assisted reading is kept as its own claim (`derivedFrom` names the original) and checked in its own right;
the original claim's result is always kept too.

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

The plan approved on 2026-12-20 (`src/agents/src/models/catalogue.ts`):

- **Claude through `claude -p`**, with the user's Northeastern login and no API key. Haiku takes the frequent, simple
  tasks; Sonnet the core reasoning; Opus is reserved for turning policy documents into rules (Step 18).
- **Ollama (`qwen3:4b`) as the backup** when Claude is not signed in; then each agent's deterministic path.
- Each call runs `claude -p --model <haiku|sonnet> --system-prompt <role> --json-schema <strict schema>
  --output-format json --tools "" --no-session-persistence --strict-mcp-config`, with the prompt on stdin. No variable
  ending in `API_KEY` is passed to the process, so the signed-in account is always the one used. The output is
  validated again here.
- Every call is traced as a span under its agent and counted in the receipt (P12). The Judge makes none.
- Tests use scripted and recorded replies. `RecordingModelClient` saves a real run, and `RecordedModelClient` replays
  it.

**First real run (2026-12-20, `reports/agents/claude-smoke.json`, logged in `RUN_LOG.md`):**
- One wrong reply reviewed with real Claude: 4 calls (Haiku 2886 ms, Sonnet 1965, 1869 and 2802 ms), outcome FIX for
  EP-2.
- The correction note was written by Sonnet and passed the numbers check.
- The replies are saved in `fixtures/recorded/claude-smoke.json` and replayed by a test.
- Reading them showed Haiku giving the subject as "1042" for "#1042", so ids are now matched with or without "#".

To run it again (uses your Northeastern usage limit; about 10 seconds):

```bash
EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter @evalproof/agents exec vitest run
```

## Settings and their defaults

These are workspace settings, chosen on 2026-12-20 as starting values (a judgment, not a measurement):

| Setting | Default |
|---|---|
| Drafts per turn, counting the first | 3 |
| Longest draft | 4000 characters, 40 sentences |
| Records read per review | 25, each with a 3-second limit |
| Hold a reply with figures nothing checked | Yes |
| Model help | On; every step works with no model |
| Staff approval for actions above | $200.00 |
| Confirmation card expiry | 10 minutes |
| Ticket due times | Urgent 15 min, high 1 h, normal 4 h, low 24 h |

## How it was tested

85 tests run with no model and no database, plus 1 live test against real Claude (run only with `EVALPROOF_LIVE=1`):

- The three outcomes, every hold rule and every failure path above.
- Each model-powered agent with a scripted model, including each guard rejecting bad model output: a quote that is not
  the bot's words, a changed figure, a made-up amount, a record that is not the customer's, a name not on file.
- The Claude client: its exact arguments, error, timeout and unreadable output, the fallback to the next model, and
  that no `API_KEY` variable reaches the child process.
- The staff, audit and case modes; the action path; full customer conversations with a scripted bot.
- A property test (300 random replies): splitting claims across the parallel specialists always gives exactly the
  findings, verdicts and outcome the engine gives on its own.
- The same review run three times gives the same outcome, findings and receipt hash (P11). Every model call appears
  as a span under its agent, never under the Judge (P12).

## Known limits

- The ports have in-memory implementations only. Database-backed ones come with the API.
- Real Claude has reviewed one reply so far. How well each agent performs across many replies is measured in the
  validation phase, not assumed. The Ollama backup has not run against a live model yet.
- `claude -p` adds a few seconds per call, and every call counts against the Northeastern usage limit.
- The Policy Interpreter's policy-to-rules work, the Scenario Generator, Attacker, Test Builder, Incident Analyst and
  Report Writer are later steps.
- The conversation's subject is the first record id in the most recent customer message that names one. A message naming
  two orders makes the first one the subject.

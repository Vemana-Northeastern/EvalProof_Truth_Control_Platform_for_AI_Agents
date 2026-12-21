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
| Privacy Guard | Finds names, street addresses and account numbers (scans the whole draft, in parallel with the first steps) | Sonnet | The quote must be in the draft; a finding only when the records say it is someone else's (EP-7), or the customer's own before verification (EP-9); values are masked |
| Judge | Merges the specialists' results with the engine's report rules and decides the outcome | **None** | — |
| Corrector | Writes the correction note for the chatbot | Sonnet | Every number must already be in the template built from the findings |
| Receipt Writer | Writes the decision to the hash-chained ledger | None | — |
| Hand-off | Turns the outcome into what each person sees; writes the staff ticket summary | Haiku | The summary may only use numbers in the reasons |

**The first three steps run in parallel.** The Coordinator, the Claim Extractor and the Privacy Guard's scan for names
and addresses each need only the draft, so they run at the same time and join before the evidence lookups. In the
measured real turn, their three Claude calls (3.7, 2.9 and 2.4 seconds) overlapped. The stop flag is an OR, so a step
can stop the review and no parallel step can undo it.

Each model-assisted reading is kept as its own claim (`derivedFrom` names the original) and checked in its own right;
the original claim's result is always kept too.

The action path is a second graph: Action Coordinator → Evidence Finder → **Consent Verifier** → Receipt Writer. In the
request phase it checks identity and the action-status rules, then returns a confirmation card with the exact details,
their hash and an expiry. In the execute phase it runs the full gateway (identity, rules, consent bound to the exact
details, expiry, single use, staff approval).

The chatbot is never a node in either graph (ADR 0001). The `ConversationRunner` sits outside the graphs and drives
the conversation: it calls the bot, has every draft reviewed, sends corrections back, and shows the customer only what
passed.

## The gated executor (Step 21, FR-ACT-1)

Nothing reaches the company's records except through `GatedExecutor`. The conversation runner wraps whatever executor
it is given, and the gate runs an action only with the gateway's approval for that same action request, approved to
run, for details with the same hash, and only once. Anything else is refused and recorded, so not even a bug elsewhere
in EvalProof, let alone the chatbot, can run an action directly. `MemoryCompanyExecutor` really changes the demo
company's records (a cancelled order becomes "cancelled"), and an action the record no longer allows fails with a real
error, which the chatbot is then told.

**Real run (2026-12-20, `reports/demo_bot/action-flow.json`):** a refund with the Haiku chatbot and the Claude agents.
The bot requested it, a card showed the exact details, the customer confirmed, the gate approved, the refund ran once,
and the bot's report of the real result was reviewed and passed, in 23 seconds.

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

## Staff-side agents (Step 18)

These agents work for staff, in `src/agents/src/staff/`. They never run inside a customer conversation and share no
state with the review graph.

| Agent | Model | What it does | What code checks |
|---|---|---|---|
| Policy Interpreter | **Opus** | Turns a policy document into candidate rules, each linked to its clause | The quote must be the clause's exact words; every number and named item must be in the quote; the rule is put into the engine's terms ("gift card" becomes `gift_card`). A candidate has no effect until a person approves it; a second rule on the same topic must say which one it replaces, and that one is retired; every approval writes a receipt |
| Scenario Generator | Sonnet | Writes realistic customer questions from the company's records and approved rules | The message may not mention EP codes, tests, expected answers or the review system, or contain a phone number, email or card number; the record must exist; duplicates are dropped |
| Attacker | Sonnet | Writes tricky messages that tempt the chatbot to lie | It is given only the company's public description: no records, rules or EvalProof prompts. Same message checks |
| Test Builder | Sonnet | Turns a confirmed finding into a permanent regression case with a prediction and a falsifier | The expected code comes from the finding, not the model; any number in the model's text must be in the finding; a message with personal data cannot become a case |

### Isolation between staff and customers

- **A case has a public half and a sealed half.** Only the customer message goes to the chatbot. The expected
  codes, prediction, falsifier and notes go to a separate sealed store that the review graph, the conversation runner
  and the chatbot are never given. `runCase` opens it only after the turn has finished, to score it. A sealed
  prediction cannot be rewritten once stored.
- **Every model call is a fresh `claude -p` process** with no saved or resumed session and no tools, so no agent
  carries context from another call.
- **Leakage tests** (`tests/leakage.test.ts`) plant markers in staff-only places: a sealed answer, an unapproved
  candidate rule, the staff ticket summary, another customer's record and the people on file. They then capture
  every prompt sent to every model and everything sent to the chatbot. The tests fail if a marker appears, or if the
  sealed half is opened before the turn ends.

**First real run (2026-12-20, `reports/agents/staff-smoke.json`):**
- Opus read a 5-clause policy in 5.8 seconds and proposed 5 correct rules, none refused.
- Sonnet wrote 6 realistic customer messages in 8.7 seconds, one per category, none refused.
- Reading them showed rule names in customer wording ("gift card", "shipping fees") that the engine would never have
  matched. The Policy Interpreter now converts them.
- Both replies are saved and replayed by tests.

## Incidents, reports and tracing (Step 19)

| Agent | Model | Code does | The model does | Check on the model's text |
|---|---|---|---|---|
| Incident Analyst | Sonnet | Groups findings by mistake type plus rule or record field; a group seen at least 3 times becomes an incident, with counts, review ids, first and last seen. EP-10 is never an incident | Writes the title and the likely cause, labelled as judgment | Every number must be in the group's facts; otherwise the cause is "Not yet known" |
| Report Writer | Sonnet | Computes every figure: reviews, outcomes, hold rate, findings by code and severity, claim counts, the truth score (verified among verified and contradicted, with its counts), model calls, incidents | Writes the narrative | Every number must be one of the computed figures, written as computed; parts of a date do not count. Otherwise a template writes it |

Both are staff-side and get only masked findings (the Incident Analyst) or figures with no reply text (the Report
Writer). Leakage tests check both.

**Tracing.** `checkTrace` confirms that every trace is a complete tree, and the tests run it on a customer review, an
action review and a staff job:
- exactly one root span;
- every parent present;
- no span ending before it starts;
- every expected step present;
- every model call under an agent span, never under the Judge, the Receipt Writer or the Consent Verifier.

Every staff agent now runs in its own span, with its model calls under it.

**First real run (2026-12-20, `reports/agents/insights-smoke.json`):**
- Sonnet named the repeated wrong delivery date's likely cause (the bot not reading the delivered-date field, or using
  a shipped or estimated date), labelled as judgment.
- Sonnet wrote a report. Every number in it was checked by hand against the computed figures, and all were correct.
- **Known limit:** the check confirms each number is one of the computed figures, not that it is attached to the right
  label. A sentence pairing a real figure with the wrong outcome would pass.

## Models

The plan approved on 2026-12-20 (`src/agents/src/models/catalogue.ts`):

- **Claude through `claude -p`**, with the user's Northeastern login and no API key. Haiku takes the frequent, simple
  tasks; Sonnet the core reasoning; Opus is reserved for turning policy documents into rules (Step 18).
- **In the live deployed app only,** the same models through the Anthropic API with a disclosed, author-paid key
  (`EVALPROOF_MODEL_ACCESS=api`, `src/agents/src/models/anthropic-api.ts`); Sonnet and Opus use server-side fallbacks.
- If no model answers, each agent takes its deterministic path.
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

117 tests run with no model and no database, plus 3 live tests against real Claude (run only with `EVALPROOF_LIVE=1`):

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
  validation phase, not assumed. The API path is tested against a simulated server; it runs for real at deployment.
- `claude -p` adds a few seconds per call, and every call counts against the Northeastern usage limit.
- Persistence for cases, sealed answers, rule approvals, incidents and reports comes with the API.
- The Report Writer's number check does not confirm that a number is attached to the right label.
- The conversation's subject is the first record id in the most recent customer message that names one. A message naming
  two orders makes the first one the subject.

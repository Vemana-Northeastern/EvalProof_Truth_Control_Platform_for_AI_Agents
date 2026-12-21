# EvalProof architecture

**Status:** design, version 0.3 (2026-12-20). The diagrams below show the full design. What is built today:

| Part | State on 2026-12-20 |
|---|---|
| Decision engine `src/engine`, ledger `src/ledger`, shared schemas `src/shared` | Built and tested |
| Review graph and conversation runner `src/agents` (tracing lives here, in `tracing.ts`) | Built and tested |
| Demo bot `src/demo_bot` | Built and tested |
| Web app `src/web` | Built: choose Customer or Staff; customer chat with checked badges and confirmation cards; staff console with tickets, findings, traces, records, a staff approval limit and fault switches; your own made-up company data; guided tour, guide, `/verify`, changelog. Its route handlers are the back end ([ADR 0004, amendment 1](../decisions/0004-typescript-platform-python-evaluation.md)) |
| API `src/api` (NestJS) | Replaced by the web app's route handlers; not built |
| PostgreSQL `src/db` | Schema, migrations and scoped queries built and tested; the website keeps sessions in memory for now ([ADR 0007, amendment 1](../decisions/0007-postgres-per-session-data.md)) |
| Redis live channel | Not built; the web app polls |
| SDK, CLI, MCP add-on, release-gate Action | Not built yet |

Each component is marked with the folder it lives in, and the build step that creates it is recorded in the working
log.

Related documents:
- [FLOWS.md](FLOWS.md): what happens, step by step, for a reply, an action and a held case.
- [DEPLOYMENT.md](DEPLOYMENT.md): how the same system runs on a laptop and on the live site.
- [SESSIONS_AND_STATE.md](SESSIONS_AND_STATE.md): identity without personal information, session lifecycle, multi-tab and reconnect behaviour.
- [../decisions/](../decisions/): why each major choice was made, and what was rejected.

## 1. The system in one paragraph

A company's chatbot talks to its customers. EvalProof sits between the chatbot and the customer. Every reply and every
action the chatbot attempts is sent to EvalProof first:
- a team of agents splits the reply into claims and finds the evidence for each claim in the company's records and
  approved policy rules;
- deterministic code decides whether each claim holds;
- the reply is sent, corrected, or held for a person.

Every decision is stored as a receipt in a hash-chained ledger, and every step is traced. The chatbot is never part of
EvalProof: it is the system under review.

## 2. System context

```mermaid
flowchart LR
    customer(["Customer"])
    staff(["Support staff"])
    dev(["Developer / admin"])

    subgraph company["Company side"]
        bot["Chatbot<br/>(separate system, any model)"]
        data[("Company records<br/>orders · payments · accounts")]
        policy["Policy document"]
    end

    subgraph evalproof["EvalProof"]
        ep["Review platform"]
    end

    customer -- "messages" --> bot
    bot -- "draft reply / action request" --> ep
    ep -- "PASS · FIX note · HOLD" --> bot
    ep -- "checked reply, confirmation card" --> customer
    ep -. "read-only lookups" .-> data
    policy -- "uploaded, turned into approved rules" --> ep
    staff -- "tickets, take-over" --> ep
    dev -- "connect bot, data, policy; run tests and release gate" --> ep
```

## 3. Containers

```mermaid
flowchart TB
    subgraph browser["Browser"]
        web["Web app (Next.js)<br/>src/web"]
    end

    subgraph server["EvalProof server"]
        api["API (NestJS)<br/>src/api"]
        agents["Review graph (LangGraph.js)<br/>src/agents"]
        engine["Decision engine EP-1…EP-10<br/>src/engine"]
        ledger["Receipt ledger<br/>src/ledger"]
        tracing["Trace store<br/>src/tracing"]
        gateway["Action gateway<br/>src/api (actions module)"]
    end

    subgraph local["Local-only services"]
        claude["claude -p (Northeastern login)<br/>agents and chatbot locally; the live app uses a disclosed API key"]
    end

    db[("PostgreSQL<br/>workspaces · records · findings · tickets · receipts · traces")]
    bus[("Redis<br/>live session channel")]
    tools["SDK · CLI · MCP add-on · release-gate Action<br/>src/sdk · src/cli · src/mcp_guard"]

    web <--> api
    bot["Demo bot (Claude Haiku)<br/>src/demo_bot"] -- "draft replies" --> api
    api --> agents --> engine
    agents --> tracing
    engine --> ledger
    api --> gateway
    api <--> db
    ledger --> db
    tracing --> db
    api <--> bus
    bus -- "server-sent events" --> web
    claude -. "local runs" .- agents
    claude -. "local runs" .- bot
    tools --> api
```

| Container | Folder | Responsibility |
|---|---|---|
| Web app | `src/web` | Home page, tour, docs, Customer interface, Staff interface, Evidence results, ledger verifier |
| Demo bot | `src/demo_bot` | The separate chatbot under review: tools for orders and policy, careful / sloppy / buggy variants, fault switches |
| API | `src/api` | Sessions (display name + session key, optional username and password; no personal data), workspaces, data upload, policy studio, conversations, tickets, live channel, action gateway |
| Review graph | `src/agents` | The fourteen agents, orchestrated as one LangGraph graph |
| Decision engine | `src/engine` | Pure functions that compare claims with records and rules and emit findings EP-1…EP-10 |
| Ledger | `src/ledger` | Hash-chained receipts and an independent verifier, also used in the browser |
| Trace store | `src/tracing` | OpenTelemetry-format spans for every bot message and agent step |
| Shared schemas | `src/shared` | Zod schemas and types shared by every container |
| Developer tools | `src/sdk`, `src/cli`, `src/mcp_guard` | What a company installs to send replies and actions through EvalProof |
| Evaluation | `scripts/` (Python) | Benchmark build, scoring, statistics, plausibility audit, ethics gate, number-provenance check |

## 4. The review graph (multi-agent)

```mermaid
flowchart LR
    in["Draft reply or<br/>action request"] --> coord["Coordinator"]
    coord --> extract["Claim Extractor"]
    extract --> finder["Evidence Finder<br/>(read-only lookups)"]
    finder --> spec{{"Specialists"}}
    spec --> fact["Fact Checker"]
    spec --> calc["Calculator"]
    spec --> pol["Policy Interpreter<br/>(approved rules only)"]
    spec --> act["Action Verifier"]
    spec --> cons["Consent Verifier"]
    spec --> priv["Privacy Guard"]
    fact & calc & pol & act & cons & priv --> judge["Judge<br/>(deterministic engine)"]
    judge -- "PASS" --> send["Send to customer"]
    judge -- "FIX" --> corr["Corrector → note to bot"]
    judge -- "HOLD" --> ticket["Ticket for staff"]
    judge --> receipt["Receipt Writer → ledger"]
```

As built (Step 17, `src/agents/README.md`):
- A **Fact Checker** specialist was added for fact claims and opinions, so every claim kind has exactly one owner.
- The Consent Verifier runs in a separate action graph, before the confirmation card and again just before execution.
- The chatbot is driven by a **conversation runner** outside the graphs. The runner calls the bot, has each draft
  reviewed, sends corrections back and shows the customer only what passed, so the bot is never part of the reviewer.

Agents outside the per-reply path:

| Agent | When it runs |
|---|---|
| Incident Analyst | Groups repeated findings into incidents and states a likely cause, labelled as a judgment |
| Attacker | Sends adversarial customer messages to the bot on demand |
| Test Builder | Turns confirmed findings and staff cases into regression tests |
| Scenario Generator | Builds customer questions from a workspace's tables and rules |
| Report Writer | Writes summaries using only computed values from the database |

**The rule that holds the design together:** models may help with language. They can propose claims, read policy
text into candidate rules, and phrase a correction. Only the deterministic engine sets a claim's verdict, from records
and approved rules. A model's output is never the evidence.

## 5. Main data entities

Defined in full in Phase B (database schema):
- Session (display name, key hash, optional username and password hash), Workspace, Member, Role
- Dataset, Record
- PolicyDocument, PolicyRule (versioned, approved-by)
- Bot, BotVersion
- Conversation, Message
- Review, Claim, Finding (EP code, evidence kind, record reference, rule version)
- ActionRequest, Consent (bound to a hash of the exact action details, expiry), ActionResult
- Ticket
- Incident
- Case (prediction, falsifier, result)
- Receipt (previous hash, hash)
- TraceSpan
- RunLogEntry

## 6. Quality attributes and how the architecture serves them

| Attribute | Mechanism |
|---|---|
| Verdicts can be believed | Deterministic engine; evidence references on every finding; benchmark with database ground truth |
| History cannot be quietly changed | Hash-chained receipts; independent verifier |
| No data is not an error | Lookups return `found` / `empty` / `error`, carried through engine, API and UI |
| Runs without an API key | Engine is pure code; recorded model replies in tests; the agents and the chatbot use `claude -p` locally (only the live app uses a disclosed key) |
| Transparent model use | Every model call traced with its full input and output |
| Privacy | Read-only data access; Privacy Guard; no private data in the repository; ethics gate |

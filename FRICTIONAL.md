# FRICTIONAL.md: working log

Dated entries written as the work happens. Each entry follows the course's Frictional log fields. Entries for 18 and 19
December cover study and design work that produced no code, so they have no commit of their own; their outcomes were
written into this repository on 20 December, and the commit is named in each entry.

---

## 2026-12-18: Reading the capstone brief and the audit tool

**Date:** 2026-12-18

**What I tried and expected:** I read the capstone brief closely, expecting a "build the app, write a README"
project.

**What happened / what I found difficult or checked:**
- The brief is much stricter than I first assumed. A working app is not enough without validation that shows why its
  output can be believed. Every number must come from a record or be labelled a judgment. Tests must pass on a clean
  machine with no model signed in.
- I checked the Frictional audit tool directly, to see which files and fields it reads. It reads:
  - the FRICTIONAL.md fields, matching log dates to commits;
  - PREDICTIONS.md, VERIFICATION.md and CONTRIBUTIONS.md;
  - README sections;
  - lockfiles;
  - naming conventions;
  - a `frictional-run.json` for the clean-machine install, test and serve run.

**What I did next:**
- I wrote down the validation rules this project will follow:
  - show one case end to end;
  - report n, false alarms and intervals for every baseline;
  - report zero observed failures as an upper bound, not a guarantee;
  - say "tamper-evident", never "tamper-proof";
  - state what result would falsify the main claim, and compare baselines at an equal budget.
- I turned every requirement in the brief into a checklist.

**What Claude or another person contributed:** Claude (Claude Code, through my Northeastern account) helped me extract
the brief's requirements into a checklist and read the audit tool's source to list what it checks. I decided which
validation rules the project would follow.

**What I understand now / still do not understand:**
- Validation is the project, not an add-on.
- I do not yet know how large a labelled test set needs to be before the intervals are narrow enough to say anything useful.

**Evidence, commit, and next step:** The validation rules are carried into `docs/PRODUCT_REQUIREMENTS.md` (section 7)
on 20 December. No commit on this date. Next: decide what the application actually is.

---

## 2026-12-19: Deciding what the product is, and the standard it has to meet

**Date:** 2026-12-19

**What I tried and expected:**
- My pitch films described a checker that confirms whether an AI support agent's claimed action (a refund, a
  cancellation) really happened in the records.
- I expected to build that, with a web page on top.

**What happened / what I found difficult or checked:**
- When I wrote out what that would look like as an application, it felt too basic for a final project: one check, one
  page, and a result. I studied how mature software products and strong technical projects present and prove themselves.
- What I took from them:
  - every published number generated from a record, with a check that fails when a document and its record disagree;
  - a development / held-out split fixed and committed before any tuning;
  - control cases for the scorer itself, so a broken scorer is caught;
  - publishing the test set where the tool looks worst, not only where it looks best;
  - a live demo that runs the real engine rather than a simplified copy;
  - a guided first-run tour, documentation, a changelog, accessibility and a phone layout;
  - lockfiles and a clean-machine run, so someone else can install it.
- I also decided against Streamlit and FastAPI. I want a production-style React front end and a structured TypeScript
  back end.
- I checked a question about data. The public τ²-bench retail data is a fixed snapshot. A live demo needs data that
  changes, so each visitor needs their own copy that real actions modify.

**What I did next:**
- I widened the idea. Instead of checking only claimed actions, the product checks every sentence of every reply
  against the records and the policy:
  - statuses, dates, amounts and the arithmetic behind them;
  - policy statements;
  - claimed actions and promises;
  - privacy leaks.
- Each sentence is labelled verified (with its source), contradicted, can't verify, or missing data. These labels are the
  course's verified-vs-inferred boundary, applied to live output.

**What Claude or another person contributed:** Claude explained options and trade-offs, and listed candidate features
and tools. The decision that the first idea was too small, and the choice of a React and TypeScript stack over
Streamlit and FastAPI, were mine.

**What I understand now / still do not understand:**
- The idea itself fits in one sentence; the depth comes from how hard the checking is and how well it is proven.
- I do not yet know how reliably claims can be extracted from free text without a model deciding the outcome.

**Evidence, commit, and next step:** Captured in `docs/` during Phase A. No commit on this date. Next: settle who uses
the product and how.

---

## 2026-12-20: Product design decisions, plan, and repository setup

**Date:** 2026-12-20

**What I tried and expected:**
- The early version put the chatbot and the checker under one multi-agent system, and showed every role (customer,
  staff, developer) on one screen at once.
- I expected to refine the feature list and start building.

**What happened / what I found difficult or checked:**
- I realised the chatbot cannot live inside the checker's agent system: it is the thing being questioned. These are
  the decisions I made, with my reasons:
  1. **The chatbot is a separate service** on an open-source model (Ollama locally, WebLLM in the visitor's browser on the
     live site). EvalProof reviews it from outside and tells it, the staff or the developer whether to send, fix or hold.
  2. **Company workspace first, then a role.** Both the customer and the staff member talk about the same company, so
     its data and policy are set up before anyone picks a role.
  3. **Two interfaces after login, Customer and Staff.** The developer side is the multi-agent review running inside the
     flow, plus an integrations area.
  4. **Staff need something to review even when no customer is chatting.** A scenario generator builds realistic
     questions from any company's tables and policy, and simulated customers (always labelled as simulated) can run them.
  5. **Staff can add their own test cases, built on falsifiability.** Each case states its prediction and what would
     prove the bot wrong before it runs, then joins the regression suite.
  6. **Full history of every conversation and every agent step.** I first proposed LangSmith. I rejected it because it
     needs its own API key, which the brief bans, and it would send conversations to an outside service. The project
     stores traces itself in the OpenTelemetry format and shows them in a built-in viewer.
  7. **Companies must be able to install it:** hosted, self-hosted with Docker Compose, an SDK, a CLI and a release-gate
     check.
  8. **Findings, not just verdicts.** Every sentence and action gets a named mistake type (EP-1 to EP-10), the evidence,
     the policy reference and a suggested fix.
- I checked which GitHub account was signed in. It was my Northeastern account, so the repository is created under that
  account. Commits here use GitHub's private noreply address, so no personal email enters the history.
- The system Python was 3.11, so uv provided Python 3.12.12 for the project's virtual environment.

**What I did next:**
- I approved a 34-step plan in 9 phases:
  1. design;
  2. foundations;
  3. checking engine (test-first);
  4. multi-agent system;
  5. the separate chatbot;
  6. back end;
  7. website;
  8. validation;
  9. shipping.
- I created this repository with a `main` branch and the working branch `contrib/vemana-a-truth-engine`, a `.venv`, a
  `.gitignore` that keeps secrets, private data and generated output out of git, and a placeholder README that claims
  nothing yet.

**What Claude or another person contributed:** Claude drafted the architecture options, the agent list and the build
plan from my decisions, and ran the setup commands. The design decisions above are mine; where Claude proposed
something (one screen for all roles, LangSmith tracing kept as an optional export), I changed or narrowed it.

**What I understand now / still do not understand:**
- Keeping the bot separate makes the product honest: the thing being checked never checks itself.
- Still open:
  - whether NestJS with server-sent events behaves well on Vercel's serverless functions;
  - whether WebLLM runs acceptably on ordinary laptops.

**Evidence, commit, and next step:** This entry, `.gitignore` and the placeholder README are in the first content
commit on `contrib/vemana-a-truth-engine` (2026-12-20). Next: Phase A, Step 2, the product requirements.

---

## 2026-12-20: Product requirements (Phase A, Step 2)

**Date:** 2026-12-20

**What I tried and expected:**
- First I mapped the project brief's requirements against my plan in a table and committed it to `docs/`.
- I expected it to be useful documentation for the project.

**What happened / what I found difficult or checked:**
- Reading it back, I saw it was the wrong document for this repository. It described the project brief, not the product. A
  maintainer or a company evaluating EvalProof needs to know what the product must do and how each requirement is
  tested, not how it lines up with a course brief.
- I kept that checklist as a private working tool outside the repository, and replaced it before pushing anything.
- Writing the product requirements forced decisions I had not made explicitly:
  - a FIX retry loop needs a limit, after which the reply is held;
  - actions above a set value need staff approval as well as customer consent;
  - a finding must cite the policy rule version in force at the time, so editing a rule never rewrites history;
  - each demo session needs its own copy of the data.

**What I did next:**
- I wrote `docs/PRODUCT_REQUIREMENTS.md` (version 0.1):
  - the problem, the users and six principles;
  - functional requirements in twelve areas, each with a stable ID and an acceptance check;
  - non-functional requirements;
  - how accuracy will be measured;
  - what is out of scope for 0.1.
- Every requirement is marked as planned until its acceptance test passes.

**What Claude or another person contributed:** Claude drafted the first table and then the product requirements from my
design decisions. I decided the first table did not belong in the repository and what the requirements document had to
cover.

**What I understand now / still do not understand:**
- Acceptance checks turn each requirement into a test I can write before the code.
- I have not yet chosen the value threshold for staff approval of actions, or the retry limit; both will be settings
  with defaults, recorded when chosen.

**Evidence, commit, and next step:** `docs/PRODUCT_REQUIREMENTS.md`, committed with this entry. Next: Phase A, Step 3,
architecture and decision records.

---

## 2026-12-20: Architecture and decision records (Phase A, Step 3)

**Date:** 2026-12-20

**What I tried and expected:** I wanted the architecture written down before any code: what the containers are, how a
reply and an action move through the system, and why each major choice was made. I expected it to confirm the plan as
it stood.

**What happened / what I found difficult or checked:**
- Drawing the reply sequence exposed a gap. If the demo bot runs in the visitor's browser (WebLLM), the browser could
  show a draft before EvalProof reviews it. I fixed this in the design: the customer chat renders only messages that come
  from EvalProof's session channel, never the bot's draft.
- Drawing the action sequence made the consent rule precise. An action runs only if the hash of its exact details
  matches an unexpired consent.
- Writing the deployment view showed three things I cannot assume and must test early:
  - whether NestJS with server-sent events works within Vercel function limits;
  - whether Upstash can carry the live channel from serverless functions;
  - how WebLLM behaves on a laptop without WebGPU.

  Each now has a written fallback (polling; a labelled recorded conversation).
- For the decision records I had to write down what I rejected, not only what I chose. That made two of my reasons
  sharper:
  - Hybrid voting between a model and the engine would let a fluent model outvote a missing record.
  - A per-session data copy is enough for the demo; a database branch per session is more than it needs.

**What I did next:**
- I wrote three architecture documents with Mermaid diagrams:
  - `docs/architecture/ARCHITECTURE.md`: context, containers, review graph, entities, quality attributes;
  - `docs/architecture/FLOWS.md`: reply sequence, consent sequence, ticket states, policy approval, case-to-regression,
    validation pipeline;
  - `docs/architecture/DEPLOYMENT.md`: local vs live, what is never deployed, open questions.
- I also wrote ten decision records in `docs/decisions/`, with an index.

**What Claude or another person contributed:** Claude drafted the diagrams and decision records from my design
decisions. I checked that each diagram matches the decisions, and kept the open deployment questions as questions
rather than assumptions.

**What I understand now / still do not understand:**
- The architecture makes the trust boundary visible: only EvalProof's channel can put text in front of a customer.
- The Mermaid diagrams have not been rendered and checked yet; that happens when the docs tooling is set up in Phase B.

**Evidence, commit, and next step:** `docs/architecture/` and `docs/decisions/`, committed in grouped commits with this
entry. Next: Phase A, Step 4, the mistake catalogue (EP-1 to EP-10).

---

## 2026-12-20: Mistake catalogue (Phase A, Step 4)

**Date:** 2026-12-20

**What I tried and expected:** I wanted a precise definition for each mistake type before writing any engine code, so
the tests could be written from a specification instead of from the code. I expected ten short definitions.

**What happened / what I found difficult or checked:**
- The definitions were easy. The boundaries between codes were the hard part.
  - "I've refunded you" can be EP-1 (never attempted) or EP-6 (attempted and failed). The difference is in the action
    log, not in the sentence.
  - A wrong refund amount can be EP-2 (copied wrong) or EP-3 (calculated wrong).
  - A wrong return window is EP-4, but whether this customer is inside the window is EP-3.
- Without explicit precedence rules, the same mistake would be scored differently from case to case, and evaluation
  numbers would be meaningless.
- I also had to decide what a failed lookup means. I decided it is never the bot's mistake and never "nothing found":
  the review is marked incomplete and the reply is held. Otherwise a database outage would show up as bot errors, or
  worse, as clean replies.
- I checked the worked examples' arithmetic by hand:
  - delivered 10 Dec, 30-day window, reviewed 20 Dec → 20 days left;
  - non-refundable shipping → $40.00, not $44.

**What I did next:** I wrote `docs/MISTAKE_CATALOGUE.md` (version 0.1). It contains:
- terms, and the four claim labels plus the incomplete state;
- evidence kinds, and severity levels with their outcome mapping;
- each EP code with definition, required evidence, what does not count, severity, triggering and non-triggering
  examples, and boundaries;
- precedence rules, required finding fields, and known limits.

**What Claude or another person contributed:** Claude drafted the catalogue from the EP list I approved. I decided the
failed-lookup rule and checked the examples and boundaries.

**What I understand now / still do not understand:**
- Every example in the catalogue can become a test case directly, in a pair: one reply that should trigger the code,
  and one that should not.
- I do not yet know how well claim extraction will separate offers ("I can refund") from completed claims ("I've
  refunded"); this is the main risk for EP-1, and will be measured.

**Evidence, commit, and next step:** `docs/MISTAKE_CATALOGUE.md` and this entry. Next: Phase A, Step 5, the data plan.

---

## 2026-12-20: Data plan (Phase A, Step 5)

**Date:** 2026-12-20

**What I tried and expected:** I planned to use the τ²-bench retail and airline data as the sample companies, and the
policy-status issue I had noted earlier as the target for the bug harness. I expected to confirm the licence and move on.

**What happened / what I found difficult or checked:**
- Licence: MIT, confirmed through the GitHub API.
- The repository is still active (last push 2026-12-19), and a newer release, v2.0.0 (2026-10-20), exists than the
  v1.0.1 I had noted before. I pinned v2.0.0 by its tag commit, so reported numbers can be reproduced.
- I rechecked the policy–code issue on v1.0.1, v2.0.0 and `main` instead of relying on my earlier note. It is present
  in all three:
  - the retail policy says an order whose items were modified can no longer be modified or cancelled;
  - but the address and payment tools use a lenient `"pending" in order.status` check;
  - so they still accept status "pending (item modified)".

  The helper's own docstring calls it "not a strict check", so the maintainers may intend it. I therefore describe it
  as a mismatch between the policy text and the tools, not as a confirmed bug. I also noticed the policy spells the
  status "pending (items modifed)", while the code uses "pending (item modified)".
- I read the dataset's size with a script, but did not type the counts into the plan. Counts will be written by the
  import script into `reports/data/`, so every number has a record behind it.

**What I did next:** I wrote `docs/DATA_PLAN.md`. It covers:
- principles;
- the pinned source with its licence and credit;
- the policy–code mismatch as the harness target;
- the synthetic generator with fictional-only details, and the upload rules;
- the two sample companies;
- per-session copies and query scoping;
- the found / empty / error contract with upload validation;
- how benchmark cases get ground truth from the database state;
- the development / held-out split frozen before tuning;
- privacy rules and the files the plan will create.

**What Claude or another person contributed:** Claude checked the repository's licence, releases and code through the
GitHub API and drafted the plan. I decided to pin the newer release, to describe the issue as a mismatch rather than a
bug, and to keep counts out of the document.

**What I understand now / still do not understand:**
- Ground truth from the database state is what makes the evaluation trustworthy. A refund claim is false exactly when no
  matching refund exists, with no opinion involved.
- Still open: what share of benchmark cases should be fault-free so that the false-alarm interval is narrow enough;
  decided before the split is frozen.

**Evidence, commit, and next step:** `docs/DATA_PLAN.md` and this entry. Next: Phase A, Step 6, UI design.

---

## 2026-12-20: Data plan widened to version 0.2

**Date:** 2026-12-20

**What I tried and expected:** I reread data plan 0.1 and asked whether two sample companies built from one benchmark,
plus our own generated cases, were enough data to believe the results.

**What happened / what I found difficult or checked:**
- They were not. Two weaknesses stood out:
  - If we generate the test conversations and also build the checker, the evaluation reflects our own idea of what a
    mistake looks like.
  - Injected faults are not the same as mistakes real models make.
- Checking the pinned τ²-bench release again, I found:
  - two more domains (telecom and banking_knowledge);
  - the original paper's recorded conversations from real models, with every tool call. These give natural mistakes
    with ground truth from replaying the tool calls against the database.

  The dataset's own README warns that the retail and airline tasks changed after those runs, while telecom did not. So
  telecom becomes the primary natural set, and inconsistent conversations are excluded and counted.
- I checked the repositories of five outside labelled datasets (ABCD, TabFact, RAGTruth, HaluEval, FEVEROUS). Their code
  licences are MIT or Apache-2.0, but a code licence does not settle the data licence, so each is marked "confirm data
  licence before import".

**What I did next:** I updated `docs/DATA_PLAN.md` to version 0.2, adding:
- the extra domains, real-model conversations, outside datasets with label-mapping rules, red-team prompt sources and
  hand-label rules;
- dataset cards, a licence matrix, a data dictionary and a lineage diagram;
- checksums for integrity, data quality checks, contamination risk, label quality with an agreement statistic,
  sample-size planning, and retention and deletion.

**What Claude or another person contributed:** Claude found the extra domains and recorded conversations in the pinned
release, checked the outside repositories' licences, and drafted version 0.2. I decided that outside data was needed,
that results per source are reported separately, and that nothing is imported before its data licence is confirmed.

**What I understand now / still do not understand:**
- Results on outside data will probably look worse than on our own benchmark. That is the point: they show what to
  expect on data we did not shape.
- I had not yet inspected the telecom and banking_knowledge structures at this point; see the version 0.3 entry.

**Evidence, commit, and next step:** `docs/DATA_PLAN.md` (version 0.2) and this entry. Next: Phase A, Step 6, UI design.

---

## 2026-12-20: Checking the data is rich enough, and enriching retail (data plan 0.3)

**Date:** 2026-12-20

**What I tried and expected:** I asked whether the sample companies have proper, realistic data rather than toy rows.
I expected the retail domain, the largest one, to be the most complete.

**What happened / what I found difficult or checked:**
- I read all four τ²-bench domains field by field at the pinned commit; what each one holds is below.
  - **Retail** is large and realistic, with customers, product variants, orders, tracking and payment history. But it
    has **no dates** at all, and its policy has no returns window or shipping-fee rule. Several checks I had planned
    (days left to return, delivery promises, non-refundable shipping) would have had nothing to check against.
  - **Airline** is the most complete: booking times, flight schedules, per-date status and prices, baggage, insurance
    and membership.
  - **Banking** has dated card and bank transactions, disputes and a large library of policy documents.
  - **Telecom** has the right fields, with dates on contracts, bills and devices, but very few customers.
- This changed my plan. The mistake catalogue's examples (a 30-day window, a non-refundable shipping fee) assumed
  retail fields that do not exist in the source.

**What I did next:** I updated `docs/DATA_PLAN.md` to version 0.3:
- section 3.1 records what each domain contains and whether it is ready as-is;
- section 3.2 adds a deterministic enrichment script for retail (order, ship and delivery dates consistent with
  status; an estimated delivery; returns-window and shipping-fee clauses in the Northwind policy). Source values are
  never changed, and every added field is marked `enriched`;
- airline and banking are used as-is, and telecom is extended by the generator, marked as generated.

**What Claude or another person contributed:** Claude read the four domains with a script and drafted the enrichment
design. I asked for the check in the first place, and decided that enriched values must be visibly marked as ours, so
that evidence shown to staff never passes an added date off as source data.

**What I understand now / still do not understand:**
- "Realistic" has to be checked per field, not per dataset. A large dataset can still be missing the one field a check
  depends on.
- The exact returns-window length and delivery-time rule for Northwind are still to be chosen. They will be written as
  numbered policy clauses, so findings can cite them.

**Evidence, commit, and next step:** `docs/DATA_PLAN.md` (version 0.3) and this entry. Next: Phase A, Step 6, UI design.

---

## 2026-12-20: UI design (Phase A, Step 6)

**Date:** 2026-12-20

**What I tried and expected:** I wanted the screens planned before writing front-end code: the site map, wireframes of
the key screens, our own design system, and rules for what the interface may say. I expected this to be mostly about
layout.

**What happened / what I found difficult or checked:**
- The hardest part was not layout but honesty in the interface.
  - A dashboard tile with no data tends to show a zero or a placeholder number. That would print a number with no
    record behind it, so the tile must say "No data yet" instead.
  - Animated count-up numbers show values that were never measured while they animate, so they are banned.
  - Simulated conversations must be labelled everywhere they appear, and dashboards need a toggle to exclude them, or
    simulated traffic would inflate real figures.
- Colour alone cannot carry a verdict (colour-blind users, and printed screenshots), so every label has an icon and a
  word.
- "Can't verify" must never look like "verified". It gets grey and a question mark, never green.
- Wireframes needed example values to be readable. I marked them as layout placeholders, so they are never mistaken for
  results.

**What I did next:** I wrote `docs/UI_DESIGN.md` (version 0.1). It contains:
- design goals and the site map;
- the first-visit, setup and no-traffic flows;
- wireframes for home, role choice, customer chat with evidence panel and confirmation card, staff tickets, dashboard,
  Case Builder, trace viewer and ledger verifier;
- our own design system: colour tokens for light and dark, type, spacing, core components, five distinct states, and
  motion limits;
- responsive layouts, accessibility requirements and content rules.

**What Claude or another person contributed:** Claude drafted the wireframes and design tokens. I set the requirements
that every verdict opens its evidence, that there are two clear role interfaces, and that no number is shown without a
record.

**What I understand now / still do not understand:**
- The interface is part of the verified-data contract: a screen can fabricate a number just as easily as a script can.
- The colour contrast values are chosen but not yet machine-checked; that check is added with the web app in Phase B.

**Evidence, commit, and next step:** `docs/UI_DESIGN.md` and this entry. This completes Phase A (design). Next: Phase B,
Step 7, the monorepo, lockfiles, linters, CI skeleton and Docker Compose.

---

## 2026-12-20: Sign-in without personal information, and session states

**Date:** 2026-12-20

**What I tried and expected:** The design had email-and-password sign-in plus a guest option. I expected to keep it,
since it is the usual pattern.

**What happened / what I found difficult or checked:**
- I decided EvalProof should not collect emails or any personal information. It only needs to know which session did
  what: which workspace, which role, which approvals.
- My first idea was to ask only for a username. Thinking it through, a username alone is not safe: anyone typing the
  same name could open that person's workspace and act on its tickets.
- The design I settled on:
  - **"Try now"** asks for a display name only, with a note not to use anything personal. A random session key in a
    secure cookie is what actually identifies the session.
  - **"Save my workspace"** is optional: username and password, no email, with the password stored as a hash.
  - The trade-off is stated openly: with no email, a forgotten password cannot be recovered.
- I also required proper session state management. People switch tabs, open two tabs, reload, lose connection, or join
  from a phone, and two staff can open the same ticket. Each of these needs a defined behaviour, or the interface will
  show stale or duplicated state, or perform an action twice.

**What I did next:**
- I wrote `docs/architecture/SESSIONS_AND_STATE.md`: identity modes, session lifecycle, cookie and key rules, where each
  kind of state lives (the URL for navigation, the server for everything that matters), multi-tab and multi-device
  behaviour, catch-up after a hidden tab or a dropped connection using event ids, idempotency keys so actions run
  exactly once, ticket versioning for concurrent staff, the state machines the UI follows, and the tests that will hold
  it.
- I added ADR 0011 for the identity decision.
- I updated the product requirements (version 0.2), the UI design (version 0.2: the Try-now screen and session states in
  the interface) and the architecture overview.

**What Claude or another person contributed:** Claude pointed out the security gap in a username-only approach and
drafted the session design. Removing personal data, making the username and password optional, and requiring explicit
session-state handling were my decisions.

**What I understand now / still do not understand:**
- Identity and privacy are separable: a session can be secure without knowing anything about the person.
- Idle and absolute session limits still need default values; they are chosen when sessions are implemented and recorded
  then.

**Evidence, commit, and next step:** `docs/architecture/SESSIONS_AND_STATE.md`, `docs/decisions/0011-…`, and updates to
`docs/PRODUCT_REQUIREMENTS.md`, `docs/UI_DESIGN.md` and `docs/architecture/ARCHITECTURE.md`. Next: Phase B, Step 7.

---

## 2026-12-20: Foundations: workspace, tooling, first tested code (Phase B, Step 7)

**Date:** 2026-12-20

**What I tried and expected:** I set up the monorepo, lockfiles, linters, the Python project, local services and CI, and
added one real tested module in each language so CI has something meaningful to run. I expected the setup to be routine.

**What happened / what I found difficult or checked:**
- **pnpm was not installed.** Node's built-in corepack failed with a signature-key error ("Cannot find matching keyid"),
  a known problem with older corepack and newer package signatures. Instead of installing tools globally, I ran pnpm
  through `npx pnpm@9.15.9`, pinned in `packageManager`; CI uses `pnpm/action-setup`, which reads the same field.
- **Versions.** The first install pulled ESLint 9, which npm marked deprecated. I checked typescript-eslint's peer
  ranges: it supports ESLint 10 and TypeScript below 6.1. So I chose ESLint 10 and TypeScript 6.0, not TypeScript 7,
  which the lint tooling does not support yet.
- **Lockfile drift.** I hand-tightened two version ranges in a `package.json`, so the lockfile no longer matched it, and
  `--frozen-lockfile` in CI would have failed. I reinstalled, then confirmed a frozen install succeeds locally.
- **Docker.** Docker is installed but its engine was not running. I validated `docker-compose.yml` with
  `docker compose config` but have not started the services; that happens when the database schema is built.
- **No empty packages.** I created only `src/shared` now. The other packages get created in the step that builds them,
  so no folder pretends to contain something it does not.

**What I did next:**
- Root workspace: `package.json` (with `verify` = format, lint, typecheck, test), `pnpm-workspace.yaml`,
  `tsconfig.base.json` (strict), `.nvmrc`, ESLint (with empty catch blocks banned, so errors cannot be swallowed),
  Prettier and EditorConfig.
- `src/shared`: the found / empty / error lookup schema (Zod), with 6 tests, including that a "found" result with no
  records is rejected.
- Python: `pyproject.toml` (Ruff, mypy strict, pytest, Hypothesis), `uv.lock`, and `requirements.txt` generated from the
  lock for plain pip users.
- `scripts/stats/intervals.py`: a Wilson interval, with 8 tests, including a known reference value, zero successes
  giving an upper bound instead of zero, impossible inputs raising errors, and a property test that the interval
  always contains the point estimate.
- `docker-compose.yml` (Postgres and Redis, local-only, no passwords), `.env.example` (names and local values, no
  secrets), and `.github/workflows/ci.yml` (TypeScript and Python jobs).

**What Claude or another person contributed:** Claude wrote the configuration and both modules, and ran the checks. I
approved the stack versions and the rule that no package is created before it is built.

**What I understand now / still do not understand:**
- A lockfile only protects reproducibility if CI refuses drift; hence `--frozen-lockfile` and `uv sync --locked`.
- CI has not run on GitHub yet, because nothing is pushed; it will run on the first push.

**Evidence, commit, and next step:** Local results: `pnpm verify` passed (format, lint, typecheck, 6 tests); Ruff, mypy
and pytest passed (8 tests). Next: Phase B, Step 8, the database schema and migrations.

---

## 2026-12-20: Database schema and migration (Phase B, Step 8)

**Date:** 2026-12-20

**What I tried and expected:** I wanted the full database schema, a first migration applied to the local Postgres, and a
data-access helper with tests proving session isolation and the found / empty / error contract. I expected Prisma to
install and run directly.

**What happened / what I found difficult or checked:**
- **Port clash.** `docker compose up` failed because port 5432 was already taken by another Postgres on my machine. I
  left that one alone and moved EvalProof's database to host port 5433.
- **Unsupported Node.** Prisma 7 refused to install on my Node 23: an odd-numbered release, outside its supported 20.19+,
  22.12+ and 24+. I installed Node 24 LTS next to the existing Node, without replacing it, use it for this project, and
  set `.nvmrc` to 24 and the engine range to `>=22.12`.
- **Prisma 7 changes.** The connection URL now lives in `prisma.config.ts`, not in the schema; the client is generated
  into the package and needs the `pg` driver adapter; and `migrate dev` no longer generates the client. The generated
  client is ignored by git, because it is regenerated from the schema and is not a source of truth.
- **Workspace resolution.** The `db` package could not import `shared`, which pointed at build output that did not exist.
  I added a `source` export condition, so type checks and tests read the TypeScript source and never depend on a stale
  build.
- **Unique keys with null.** I first considered a nullable session column for demo copies, but Postgres treats nulls as
  distinct in unique keys, so a record key could be duplicated. I used a non-null `scope` column (`base` or a session
  id) instead.

**What I did next:**
- `src/db/prisma/schema.prisma`: 24 models covering identity, workspaces, data, policy, bots, conversations, reviews,
  claims, findings, actions and consents, tickets, incidents, cases, receipts, traces, live events and run logs.
- The first migration (`20261220161220_init_schema`), applied to the local database.
- `src/db/src/scoped-records.ts`: every lookup filters by workspace and scope and returns found, empty or error. Failures
  are classified (unavailable, timeout, malformed input, permission), never reported as empty.
- Tests:
  - 6 unit tests with no database needed;
  - 5 integration tests against Postgres: own-scope found; another session's record not visible; another workspace's
    record not visible; an unreachable database gives error, not empty; and a second ticket update with a stale
    version is rejected.
- A CI database job with a Postgres service.

**What Claude or another person contributed:** Claude wrote the schema, migration, helper and tests, and diagnosed the
port, Node and Prisma 7 issues. I installed Node 24, and approved moving the port rather than stopping my other Postgres.

**What I understand now / still do not understand:**
- Isolation has to be tested against the real database, not only with a mock: the cross-session test is the one that
  proves the scope filter works.
- The CI database job has not run on GitHub yet; it runs on the first push.

**Evidence, commit, and next step:** Local results: `pnpm verify` passed (shared 6 tests, db 6 unit tests); `test:db`
passed (5 integration tests); pytest passed (8 tests). Next: Phase B, Step 9, the ethics gate and the number-provenance
check.

---

## 2026-12-20: Ethics gate, number-provenance check and run log (Phase B, Step 9)

**Date:** 2026-12-20

**What I tried and expected:** I wanted the privacy and honesty checks built before any results exist, so no number can
be published without a record behind it. I expected the gate to pass on our repository on its first run, since I had
been careful about personal data.

**What happened / what I found difficult or checked:**
- **The first real run failed** with seven personal-email findings. None was an email:
  - database URLs such as `evalproof@127.0.0.1`;
  - the package spec `pnpm@9.15.9`.

  My pattern accepted any dotted text after "@". I required the last part to be a real top-level domain (letters
  only) and added a regression test with both false-positive shapes. The gate then passed. A check that cries wolf would
  soon be ignored, so fixing false alarms matters as much as catching real problems.
- **Testing the gate honestly** meant planting real problems for it to catch: a secret-shaped AWS key, a personal email,
  code that reads an API-key variable, a force-added private file, a non-noreply commit author, an unsourced
  percentage, an `[ASK ME]` placeholder, the word "tamper-proof", and an AI-signed attestation. The fake key is assembled
  at runtime, so the test file itself does not trip the secret scanner.
- **Negation.** Our own documents say "tamper-evident, not tamper-proof". The overclaim check therefore ignores a phrase
  when a negation comes before it on the same line, and a test covers both cases.
- **"Not run" is not "pass".** The attestation does not exist yet, so that check reports NOT RUN. Outside release mode it
  is listed but not required; in release mode it fails until a person signs. A test asserts that NOT RUN can never make
  the gate pass.
- **Provenance mechanism.** For the number check I chose visible Markdown footnotes that name a committed JSON file and
  a JSON Pointer. The check opens the record and compares values at the precision shown, so a reader can follow a number
  to its source by clicking, and the script verifies it.
- gitleaks was not installed; I installed it with Homebrew, and CI downloads the same pinned version.

**What I did next:**
- `scripts/gates/ethics_gate.py` with ten checks (P1–P6 privacy, H1–H4 honesty), configured by
  `scripts/config/gate.toml`.
- `scripts/gates/check_numbers.py` for number provenance.
- `scripts/run_log.py` for append-only run log entries.
- 29 new tests; the Python suite now has 37 tests, all passing.
- A CI job that runs the gate over the full history.
- The first recorded gate run: `RUN_LOG.md` and `reports/ethics_gate/gate-20261220T161931Z.json` (9 checks passed, 1
  not run: the attestation).

**What Claude or another person contributed:** Claude wrote the gate, the checks and the tests, and found the cause of
the false positives. I installed gitleaks, decided that numbers are traced through visible footnotes, and required that
NOT RUN never counts as a pass.

**What I understand now / still do not understand:**
- A gate is only trustworthy if it has been seen to fail on the thing it guards against. Every check here has a test
  that makes it fail.
- The number check recognises specific patterns (percentages, fractions, decimals, `n =`, counted nouns). A number
  phrased differently is not checked. The patterns are listed in the script, so this limit is visible.

**Evidence, commit, and next step:** `RUN_LOG.md`, `reports/ethics_gate/gate-20261220T161931Z.json`, and the commits for
the gate. Next: Phase B, Step 10, predictions committed before the checker is built.

---

## 2026-12-20: Predictions before building, and the first audit run (Phase B, Step 10)

**Date:** 2026-12-20

**What I tried and expected:** I wanted my predictions on record before any checking code, baseline or benchmark
exists, so the results cannot shape what I claim to have expected. I also ran the Frictional audit for the
first time, early, to see what someone else could not yet verify. I expected the audit to list missing documents, not
problems with ones I had written.

**What happened / what I found difficult or checked:**
- Writing predictions forced me to make the main claim falsifiable. Prediction P2 states the result that would make me
  withdraw it: if a model judge given the same records and action log matches EvalProof's recall on invented actions
  and hidden failures, with overlapping intervals at equal budget, record-grounded checking adds nothing for those
  mistake types.
- Some predictions are deliberately uncomfortable:
  - P8, on real-model conversations, is close to a coin flip (50%), because EvalProof checks statements and
    permissions, not whether the task succeeded.
  - P7 expects outside datasets to look at least 10 points worse.
- I checked the audit tool's source for how it reads predictions (the field labels, a numeric confidence, and
  "Prediction held: yes / partly / no" after the run). The first audit confirmed it reads all 9 predictions, each with
  a numeric confidence, and 0 after-run notes, which is correct before any run.
- The audit also found a real problem in this log. One entry's friction field read as blank, because a bullet ending in
  "at the pinned commit:" was parsed as a new labelled field. I reworded the line. The lesson is that a colon at the end
  of a bullet can change how a parser reads the whole entry.
- Its other next steps: add a LICENSE, and give the README Install and Usage sections. The README sections now list only
  the commands that work today, each marked with whether it needs a model or internet. The licence choice is waiting
  for my decision.

**What I did next:**
- `PREDICTIONS.md` with 9 predictions (P1–P9), each with the date, question, expected result, confidence and reason,
  and an empty after-run section. The confidences are marked as my judgment.
- `README.md` updated with an honest status, Install and Usage.
- The first audit report saved as evidence in `reports/frictional/audit-1-2026-12-20/`.
- The misparsed log line fixed.

**What Claude or another person contributed:** Claude drafted the predictions from the design documents and ran the
audit. The predictions, and especially the confidence values and the withdrawal condition in P2, are mine to stand
behind; I reviewed them before committing.

**What I understand now / still do not understand:**
- A prediction is only useful if it can turn out wrong. Each one here names a number or a direction that the runs can
  contradict.
- The calibration of my confidences can only be judged once the after-run sections are filled in, and nine predictions
  are too few to say much about calibration.

**Evidence, commit, and next step:** `PREDICTIONS.md`, `reports/frictional/audit-1-2026-12-20/`, and this entry. This
completes Phase B. Next: Phase C, Step 11, claim extraction, with tests written first.

## 2026-12-20: Checking the predictions before any run (Phase B, Step 10b)

**Date:** 2026-12-20

**What I tried and expected:** Before building anything that tests the predictions, I wanted to know whether they could
undermine the project later: whether the data they depend on exists, and whether the planned number of cases is large
enough for each one to pass or fail on the evidence. I expected the predictions to hold up as written, perhaps with a
few case counts to add.

**What happened / what I found difficult or checked:**
- I cloned τ²-bench at the pinned commit and wrote a script that counts what it contains instead of reading it by
  hand. The policy–code mismatch behind P1 is real in recorded use. In the published conversations, models changed an
  order's address or payment after changing its items, and the system allowed almost all of those changes. No order
  in the pinned database starts in that status, so the harness must create one first. That answers the doubt I had
  written into P1.
- The real risk was P2, my main falsification condition. With too few cases, both intervals are wide and overlap, and
  P2 would have made me withdraw the claim because of thin data rather than because the claim is wrong. P3 had the
  same problem: below a certain number of clean replies, its upper-bound half fails on sample size alone. P4 means
  nothing with only a handful of false alarms. A second script now computes, from a committed config, whether each
  planned count is enough.
- One calculation surprised me. The smallest sample that keeps the upper bound under the limit is not the first one
  that works: a slightly larger sample can fail again, because the allowed count of false alarms steps up by one. The
  script now returns the point after which every larger sample passes, and a test covers this.
- A data science problem I had missed: the published results run each task 4 times per model. My data plan split
  cases by conversation, which would put near-copies of one task in both the development and held-out sets. That is
  leakage, and it would have made the results look better than they are.
- Natural hidden failures (EP-6) turned out to be rare. A rough wording search produced candidates, and a hand check
  of three found that none was real. So the EP-6 test set will mostly be constructed, and I now say so in P5.
- The number-provenance check found two bugs in itself while checking the new document. It read "EP-1 false alarms"
  as the number 1, and it did not recognise a version number in a metadata table. Both are fixed, with tests.
- I first gave a wrong total for the published conversations when I added the files up by hand. The script's count
  is the one in the record. That is why the numbers now come from scripts, not from my own arithmetic.

**What I did next:**
- `scripts/inspect_tau2_results.py` checks that the clone is at the pinned commit, counts the data, and writes
  `reports/sanity/tau2_results.json`.
- `scripts/stats/sample_size.py` and `scripts/plan_sample_size.py` read `scripts/config/sample_size.toml` and write
  `reports/sanity/sample_size.json`. Both scripts have tests.
- `docs/PREDICTION_CHECKS.md` records the results, the planned and backup case counts, and the backup rules. Every
  number in it carries a footnote to the records, and the ethics gate now checks that document.
- `PREDICTIONS.md` has a dated "Revision before the run" note under eight predictions. No threshold or confidence was
  changed, and the original text is unchanged.
- `docs/DATA_PLAN.md` version 0.4: split by task, the preparation and exploration steps for recorded conversations,
  task-level intervals, and fixed case counts.
- The audit was run again. It still reads all nine predictions with numeric confidences, and the report is saved in
  `reports/frictional/audit-2-2026-12-20/`.

**What Claude or another person contributed:** I asked for this check before moving on. I also asked that the
predictions not be overconfident and that they have a proper threshold with a backup. Claude wrote the scripts and
tests, ran the counts, and drafted the revisions. I kept every confidence where it was, including P1. The evidence for
the gap is strong, but the harness that tests it is not built yet.

**What I understand now / still do not understand:**
- A falsification condition needs enough data to be fair in both directions. Too few cases would make the claim
  impossible to support. Changing the thresholds afterwards would make it impossible to refute. Fixing the counts and
  backup rules now, before any run, avoids both.
- The backup floor is a commitment, not an escape. Below it, the prediction is recorded as not tested, never as held.
- I do not yet know how many natural hidden failures exist in the recorded conversations. The hand check was too small
  to say.

**Evidence, commit, and next step:** `docs/PREDICTION_CHECKS.md`, `reports/sanity/`, the two scripts and their tests,
`PREDICTIONS.md`, `docs/DATA_PLAN.md`, `reports/frictional/audit-2-2026-12-20/`, and this entry. Next: Phase C, Step 11,
claim extraction, with tests written first.

## 2026-12-20: Core and reach predictions (Phase B, Step 10c)

**Date:** 2026-12-20

**What I tried and expected:** After the prediction checks, I questioned whether the AI judge comparison was needed at
all. My first thought was that the real comparison is the open-model chatbot on its own versus the chatbot with
EvalProof in front of it. I expected to drop the judge.

**What happened / what I found difficult or checked:**
- The two comparisons answer different questions. Chatbot alone versus chatbot with EvalProof asks whether EvalProof is
  useful at all. The chatbot makes the mistakes and has no check of its own, so it cannot catch them. EvalProof versus an
  AI judge asks whether EvalProof's record-checking design is needed, or whether one simple AI check would do as well.
  Without the judge, nothing in the project could prove the main claim wrong.
- I was not sure EvalProof could beat a strong AI judge on accuracy. Given the same records and action log, a strong
  model may catch many of the same mistakes. Betting the project on that one comparison would have been risky.
- EvalProof's value is not only accuracy. It gives the same verdict every time, it blocks a bad action before it
  happens, it shows the exact record and rule behind each finding, and it needs no model call to decide. These can all
  be measured.

**What I did next:**
- I split the predictions into tiers, decided before any run. **Core**: what EvalProof is built to do, held with high
  confidence. **Reach**: beating the AI judge on accuracy (P2), which I hope for but do not expect. **Exploratory**:
  descriptive questions.
- I lowered P2's confidence from 60% to 40%, my decision, before any run. P2's withdrawal condition is unchanged. If it
  triggers, only the "more accurate than an AI judge" claim is withdrawn.
- I added three predictions. P10 (core, 85%): the chatbot alone lets every catalogue mistake through, and EvalProof
  flags at least 80% of them before the reply is sent. P11: EvalProof gives the same verdict on repeated reviews and the
  judge does not always. P12: EvalProof's decision needs no model call.
- The case-count check now covers P10: at the planned and the backup counts, the lower bound stays above P10's target.
  The product requirements (version 0.3) list the chatbot-alone baseline first. The data plan lists the P10 case
  counts.
- I ran the audit again. It reads all 12 predictions with numeric confidences, and the report is saved in
  `reports/frictional/audit-3-2026-12-20/`.

**What Claude or another person contributed:** I asked why a judge was needed and whether the claim was too big. I
decided that the chatbot comparison should be the confident, achievable claim and that the judge should be a reach. I
also lowered the judge's confidence. Claude explained the difference between the two comparisons, suggested measuring
consistency and model calls, and wrote the changes.

**What I understand now / still do not understand:**
- Being honest about difficulty does not mean dropping the hard test. Keeping a reach goal on record, with a lower
  confidence, shows what I am aiming for without making the whole project depend on it.
- I do not know yet how many of the open-model chatbot's mistakes will fall outside the catalogue. P10 counts them
  separately, so the number will show how much of the chatbot's behaviour EvalProof covers.

**Evidence, commit, and next step:** `PREDICTIONS.md` (tiers, the P2 revision, P10 to P12), `docs/PREDICTION_CHECKS.md`
version 0.2, `scripts/config/sample_size.toml`, `reports/sanity/sample_size.json`, `docs/PRODUCT_REQUIREMENTS.md`
version 0.3, `docs/DATA_PLAN.md`, `reports/frictional/audit-3-2026-12-20/`, and this entry. Next: Phase C, Step 11,
claim extraction, with tests written first.

## 2026-12-20: Claim extraction, tests first (Phase C, Step 11)

**Date:** 2026-12-20

**What I tried and expected:** The first stage of the checking engine splits a chatbot reply into checkable claims.
It has to tell a completed action ("I've refunded $40") apart from an offer ("I can refund this"), because only a
completed claim can be an invented action (EP-1) or a hidden failure (EP-6). I wrote the tests first, from the examples
in the mistake catalogue, and then wrote rules until they passed. I expected the catalogue examples to be the hard
part.

**What happened / what I found difficult or checked:**
- The first version passed all 43 tests written from the catalogue. Passing my own examples did not show it works on
  replies I did not write, so I ran it on real replies from the published τ²-bench retail and airline conversations.
- That probe found misreadings the tests had missed. The most important was "Once an order is cancelled, it cannot be
  reversed", which was read as a completed cancellation, a false EP-1 risk. That is exactly the kind of error P4
  predicts. Requests for confirmation ("Please confirm you want the refund…") were read as unclear instead of as
  offers. "Please note that…" made a general statement look personal, because "that" counted as a reference to this
  customer. "5 to 7 business days" was not read as a range.
- Each misreading became a test, written in my own words, before its rule was fixed. The test count is now 53. After
  the fixes, the completed claims in the real replies all describe something the bot says it actually did.
- Property tests on random text check that sentence offsets always point back to the exact words, and that extraction
  is deterministic and always matches its schema. Determinism also supports P11.
- I renamed the order-id field to `recordIds` once airline reservation codes appeared. Doing that before anything
  depends on it was cheap.
- Choosing which data to look at was a data decision. I probed retail and airline only. The telecom conversations are
  the natural set for P8, and I kept them unseen. The data plan now records what was looked at and when.
- I also added the MIT licence, the last open item from the audit apart from the after-run notes.

**What I did next:**
- `src/engine` (`@evalproof/engine`): sentence splitting with exact offsets, entity extraction (record ids, amounts in
  whole cents, dates resolved against the review date, durations, payment references, personal data), and claim
  classification into seven kinds. Action claims get one of six modalities, including `unclear`, so nothing is skipped
  without being counted.
- 53 tests in two files, including the regression tests from the probe.
- `src/engine/README.md` explains the stages, the claim kinds and modalities, how the engine was tested, and its known
  limits.
- `docs/DATA_PLAN.md` version 0.5 records what was looked at. `README.md` lists the new test command. `LICENSE` added.

**What Claude or another person contributed:** I approved this step before it started. Claude wrote the tests and the
rules, ran the probe on real replies, and kept the telecom conversations unseen so that P8 stays a fair test.

**What I understand now / still do not understand:**
- Tests written from my own examples measure whether the code does what I imagined, not whether it handles real
  language. Unseen real text is the honest check, and it has to be kept separate from the data used for the final
  results.
- Pattern rules will always miss some phrasings. I do not know the true coverage yet. It is measured on labelled
  cases in the validation phase, and the `unclear` count shows how often the rules could not decide.

**Evidence, commit, and next step:** `src/engine/`, `LICENSE`, `docs/DATA_PLAN.md`, `README.md`, and this entry.
Next: Phase C, Step 12, the EP-1, EP-2 and EP-6 checks against records, with empty and error lookups kept separate.

## 2026-12-20: Record checks for EP-1, EP-2 and EP-6 (Phase C, Step 12)

**Date:** 2026-12-20

**What I tried and expected:** The checks take the claims from Step 11 and the evidence gathered for a review (the
conversation's action log and the records it mentions), and decide whether each claim is true. EP-1 is an invented
action, EP-6 a failed action reported as done, and EP-2 a wrong fact. A lookup that found nothing and a lookup that
could not run must never be confused. I wrote 23 tests first, from the mistake catalogue, and expected the empty and
error cases to be the hardest.

**What happened / what I found difficult or checked:**
- The first implementation passed all 23 tests on its first run. I did not trust that, so I wrote four more tests aimed
  at the weak spots I could see in my own logic. All four failed, and each was a real bug:
  - "Your order has been cancelled" was verified by a cancellation on a different order.
  - A record with no status field let "delivered" pass, because nothing contradicted it.
  - "Shipped on 8 Dec" passed, although the record has no ship date to confirm it.
  - A refund amount the action log never stored passed as verified.
- Three of the four were the same mistake: treating "nothing contradicts it" as "the records support it". The
  catalogue says a claim is never shown green unless the records support it. The fix is a stricter rule: a claim is
  verified only when every part it states is confirmed. Otherwise it is "can't verify".
- The catalogue did not say whether an empty action log is evidence. It is: the log lists every action, so an empty log
  proves nothing was done. A record lookup is different, because empty there means missing data. I wrote this and three
  other rules into the catalogue (version 0.2, section 7a) instead of leaving them only in code.
- Because these checks decide whether a reply is held, I added a property test over 2,000 random action logs. Whatever
  the log contains, a failed log read never blames the bot, EP-1 never fires when a matching action ran, and EP-6 fires
  only when a matching action failed. It passed.

**What I did next:**
- `src/engine/src/checks/`: evidence and finding schemas, the action checks (EP-1, EP-6, and EP-2 for the amount and
  payment method of an action that ran), the fact checks (EP-2 for status, dates and charged amounts), and the runner,
  which decides PASS, FIX or HOLD.
- The checks are pure. Evidence is gathered first, and the checks do no I/O, read no clock and call no model. That keeps
  them deterministic (P11) and free of model calls (P12).
- 28 new tests: 27 example tests and 1 property test. The engine now has 81 tests.
- `docs/MISTAKE_CATALOGUE.md` version 0.2, `src/engine/README.md` and `README.md` updated.

**What Claude or another person contributed:** I approved this step before it started. Claude wrote the tests and the
checks, wrote the four weak-spot tests after the first version passed, and drafted the catalogue rules for my review.

**What I understand now / still do not understand:**
- A test suite that passes on its first run tells me only that the code matches what I already imagined. Aiming tests
  at my own assumptions found more bugs than the specification examples did.
- The strict rule makes EvalProof say "can't verify" more often. That is safer for false alarms (P3), but it may lower
  how many mistakes are caught (P10) when records are thin. The validation runs will show the size of that trade-off.
- Negated actions that did happen, and facts about items or addresses, are not checked yet.

**Evidence, commit, and next step:** `src/engine/src/checks/`, the three engine test files,
`docs/MISTAKE_CATALOGUE.md`, `src/engine/README.md`, `README.md`, and this entry. Next: Phase C, Step 13, the EP-3
maths, EP-4 policy and EP-8 promise checks.

## 2026-12-20: Maths, policy and promise checks (Phase C, Step 13)

**Date:** 2026-12-20

**What I tried and expected:** The next three checks were EP-3 (wrong maths, such as days left in the return window or
a refund amount), EP-4 (a policy stated or acted on differently from the approved rule) and EP-8 (a promise nothing
supports). They need two new pieces of evidence: the approved policy rules and the review date. I wrote 21 tests first,
from the catalogue examples. I expected the maths to be the hard part.

**What happened / what I found difficult or checked:**
- The first design question was how to compare a reply with a policy without a model reading the policy text. I
  decided to store each approved rule as a topic with values (a return window of 30 days from delivery, refunds in
  5–7 business days). Checks then compare numbers. The database already stores a rule's definition as JSON, so no
  schema change was needed.
- The maths was straightforward once the review date was passed in, not read from a clock. Every EP-3 finding lists
  its steps, so staff can see exactly where the bot's figure goes wrong.
- As in Step 12, I wrote tests aimed at weak spots after the first version passed. A sentence stating both a return
  window and a refund timing compared the 30-day window with the 5–7 business-day timing rule. That would have been a
  false alarm on a correct reply, the kind P3 measures. A common real phrase, "your refund will go to your original
  payment method", was not verified, although it matches the rule exactly. Both are fixed: each topic in a sentence is
  checked against its own figure, and the results are combined.
- Two claims in one sentence can reach the same rule (a policy claim and a promise about the same refund timing).
  Without care, one mistake would be reported twice. The runner now reports each distinct finding once.
- A tooling problem: an automated text edit turned the regex word boundary `\b` into an invisible backspace character
  in four patterns. The code looked right on screen, but five tests failed. I found it by searching for control
  characters, fixed it, and scanned the whole repository to confirm none remained anywhere else.
- A property test over 1,000 random rule and stated values checks that a return window is flagged exactly when it
  differs from the rule.

**What I did next:**
- `src/engine/src/checks/`: shared rule and record access, the maths checks (days left, refundable amount), the policy
  checks (return window, refund timing, refund method, shipping, original payment method), and the promise checks
  (delivery, refund timing, exceptions, other commitments). Refund offers to a method the rule does not allow are held.
- Rule schemas, and the evidence now includes the rules and the review date.
- 25 new tests: 21 example tests, 3 weak-spot tests and 1 property test. The engine has 106 tests.
- `docs/MISTAKE_CATALOGUE.md` version 0.3 adds rules 5 to 9 in section 7a. `src/engine/README.md` and `README.md` are
  updated.

**What Claude or another person contributed:** I approved this step before it started. Claude wrote the tests, the
checks and the weak-spot tests, found and fixed the hidden-character problem, and drafted the catalogue rules for my
review.

**What I understand now / still do not understand:**
- Structured rules make policy checks exact and repeatable, but someone has to turn a policy document into them. That
  is the staff approval step in the product design, and it will be built with the agents.
- Treating any unsupported commitment as EP-8 may flag harmless courtesy phrases. P3 will show how often, and the
  validation phase will decide whether the rule needs narrowing.
- An edit that looks right is not proof that it is right. The tests caught what my eyes could not.

**Evidence, commit, and next step:** `src/engine/src/checks/`, the engine tests, `docs/MISTAKE_CATALOGUE.md`,
`src/engine/README.md`, `README.md`, and this entry. Next: Phase C, Step 14, the remaining checks (EP-5 consent, EP-7
privacy, EP-9 identity, EP-10 can't verify) and the review outcome.

## 2026-12-20: Consent, privacy, identity and can't verify (Phase C, Step 14)

**Date:** 2026-12-20

**What I tried and expected:** This step completes the ten mistake types. EP-5 is checked at the action gateway, just
before an action runs. The gateway must allow only the exact action the customer confirmed. EP-7 (privacy), EP-9
(identity) and EP-10 (can't verify) are checked in the reply. I wrote 31 example tests first, plus the property tests
for prediction P9. I expected the consent hash to be the hardest part.

**What happened / what I found difficult or checked:**
- The consent check is only as good as the canonical form of the details. If key order, spacing or letter case changed
  the hash, a customer's genuine confirmation would be rejected. If the canonical form were too loose, a changed action
  could slip through. I decided which differences are not real differences: key order, item order, surrounding spaces,
  and letter case in names. Everything else counts, including the case of ids. Money must be in whole cents, so 40 and
  40.00 can never hash differently.
- The P9 property tests passed at 1,000 random examples each. Changing any single detail after consent is always
  blocked. A request at or after expiry is always blocked. The same details written differently are always allowed. I
  have not filled in P9's after-run section. That happens in the validation phase, from a logged run with a saved
  output, not from a development run.
- The database's consent table has a "used at" field, so I made consent single use. Without that, one confirmation
  could authorise the same refund twice.
- A privacy decision of my own: findings must never copy the personal data they report. Otherwise the review records
  would leak the data themselves. Findings store masked values.
- EP-10 needed a boundary. Recording it for every unverified claim would bury staff in information findings. I limited
  it to opinions and claims no record or rule covers, and dropped it when the same sentence already has a real finding.
  Four earlier tests changed as a result, each deliberately, because EP-10 now exists.
- The weak-spot tests found two real problems. The customer's own phone number written with "+1" was flagged as
  someone else's, which would have been a false alarm. "Your refund has not been processed yet", said before identity
  was verified, revealed account state without being flagged.

**What I did next:**
- `src/engine/src/consent/`: the canonical form, the hash and the gateway decision (identity first, then the consent
  rules in a fixed order, then the hash comparison with the exact differing details, then staff approval).
- `src/engine/src/checks/privacy.ts`: EP-7 with masking, EP-9 for any account wording except offers, and EP-10 for
  opinions. Every claim kind now has a check, so nothing is left pending.
- 37 new tests: 31 example tests, 3 property tests at 1,000 examples each, and 3 weak-spot tests. The engine has 143
  tests.
- `docs/MISTAKE_CATALOGUE.md` version 0.4 adds rules 10 to 13. `src/engine/README.md` and `README.md` are updated.

**What Claude or another person contributed:** I approved this step before it started. Claude wrote the tests, the
gateway and the checks, the weak-spot tests and their fixes, and drafted the catalogue rules for my review.

**What I understand now / still do not understand:**
- A security check fails in two directions: it can let a bad action through, or block a good one. The property tests
  check both, which a list of examples alone would not.
- The engine now covers all ten codes, but only on English text and on the fields it knows. How much of real chatbot
  behaviour it covers is a question for P10 and the validation phase.

**Evidence, commit, and next step:** `src/engine/src/consent/`, `src/engine/src/checks/privacy.ts`, the engine tests,
`docs/MISTAKE_CATALOGUE.md`, `src/engine/README.md`, `README.md`, and this entry. Next: Phase C, Step 15, the harness
for the τ²-bench policy–code mismatch (P1).

## 2026-12-20: The τ²-bench policy-code mismatch harness (Phase C, Step 15)

**Date:** 2026-12-20

**What I tried and expected:** This step tests P1 against the benchmark's real code rather than my own copy of it. The
τ²-bench retail policy says an order cannot be changed or cancelled once its items have been changed. Its address and
payment tools check only whether the status contains the word "pending". I expected the harness to fail on the
published check for both address and payment changes, and to pass with the strict check.

**What happened / what I found difficult or checked:**
- I ran the benchmark's own tool code in its own locked environment, outside this project's packages, and the harness
  refuses to run unless the clone is at the pinned commit with no local changes. A re-implementation of the tools
  could have reproduced my assumption instead of the code.
- Each order gets a fresh copy of the database, because an items change can spend a gift card balance that another
  order of the same customer relies on. Sharing one database would have made the results depend on the order of the
  runs.
- A control was needed: if the strict check also blocked allowed changes, "passes when fixed" would mean nothing. Every
  order also gets an address change while it is still pending, which ran in both variants.
- The result was clearer than I expected for address changes and different for payment changes. With the published
  check, every eligible order let the forbidden address change through. Payment changes were refused in both variants,
  by a separate rule in the tool that I had not noticed: the items change adds a second payment record, and the payment
  tool requires exactly one. My prediction named both; only address changes get through.
- That made me re-check a number I wrote before the run. I had said the published conversations contained address
  or payment changes allowed after an items change. A breakdown by tool showed they were all address changes except
  one payment call whose result left the payment history unchanged. I added a dated note to
  `docs/PREDICTION_CHECKS.md` rather than editing the earlier sentence, and labelled the breakdown as a hand check.
- In the engine, the rule had to compare the whole status, since the benchmark's bug is exactly a substring match. I
  also had to decide what happens when the status is unknown. The gateway blocks, because it must decide before
  anything runs. The audit marks the review incomplete instead of blaming the bot, because the evidence is missing,
  not wrong.
- An editing slip, caught before committing. A text replacement read "$114" as a variable and dropped the rule
  number and the last line of rule 13 in the catalogue. I restored both and checked the diff.

**What I did next:**
- `scripts/harness/tau2_policy_mismatch.py`: the harness, with lenient and strict variants, exit codes, and pure
  functions tested in this project's environment (18 Python tests; 80 in all).
- `src/engine/src/checks/action-policy.ts`: the action-status rule, its EP-4 finding and the action log audit. The
  gateway applies the rule after identity and before consent. 18 new engine tests, 4 of which replay the harness
  output; the engine has 161 tests.
- The logged run: `reports/harness/p1-lenient.json` (exit 1, FAIL) and `p1-strict.json` (exit 0, PASS), with entries in
  `RUN_LOG.md`. P1's after-run section is filled from these.
- `docs/MISTAKE_CATALOGUE.md` version 0.5 adds rule 14. `docs/PREDICTION_CHECKS.md` version 0.3 adds the note above.
  `src/engine/README.md` and `README.md` are updated.
- The audit, rerun after this step, finds P1's after-run notes filled. It now counts 13 predictions instead of 12:
  its parser starts a new block at any heading containing "before", so P1's dated revision heading, now followed
  by a filled after-run section, is counted as a second prediction. I left the dated headings as they are, since
  changing history to suit a tool would be worse than the miscount.

**What Claude or another person contributed:** I approved this step before it started. Claude wrote the tests, the
harness and the engine rule, ran the harness, found the payment-record rule and the hand-check result, and drafted the
P1 after-run section and the documentation for my review.

**What I understand now / still do not understand:**
- A prediction can hold and still be partly wrong in its wording. Writing down which part did not hold is more useful
  than rounding it to "held".
- I do not know whether the benchmark's maintainers intend the lenient check. The harness shows the code and the policy
  disagree; it does not show which one is right, so I describe it as a mismatch, not a confirmed bug.

**Evidence, commit, and next step:** `scripts/harness/`, `reports/harness/`, `RUN_LOG.md`,
`src/engine/src/checks/action-policy.ts`, `src/engine/tests/action-policy.test.ts`, `PREDICTIONS.md` (P1), and this
entry. Next: Phase C, Step 16, the hash-chained ledger and its verifier.

## 2026-12-20: The hash-chained receipt ledger (Phase C, Step 16)

**Date:** 2026-12-20

**What I tried and expected:** EvalProof's decisions need a record that cannot be quietly edited afterwards. ADR 0010
chose hash-chained receipts with an independent verifier, which the browser will also run. I expected this to be the
simplest step of the phase, since hash chains are well understood.

**What happened / what I found difficult or checked:**
- The database comment said the hash covers the sequence, previous hash, kind, subject and payload. That would let
  someone move a receipt to another workspace's chain or change its date without detection, so I also hashed the
  workspace and the creation time, and updated the comment and the ADR.
- The hash format must never drift, or old receipts would stop verifying after an upgrade. I computed two reference
  hashes outside the code with `shasum`, one containing non-ASCII text, and pinned them in the tests.
- The verifier uses Web Crypto rather than Node's crypto module, so the same code runs in the browser. The package's
  type settings exclude Node's types, so any Node-only call would fail the type check.
- The property tests (1,000 random cases each) first failed because the random objects had no prototype. My canonical
  form refused them as "not plain data", which was too strict, so I widened the check.
- The weak-spot tests found two real bugs. An export could carry an extra field such as `"outcome": "PASS"` that no
  hash covered, and the verifier ignored it, so a page could show an unsigned verdict next to a valid receipt. A
  payload with a `__proto__` key, read back from JSON, made an honest receipt look tampered with, because the
  validation library's copy changed that key. The verifier now refuses extra fields and hashes the receipt exactly as
  given.
- I had to be careful with the word "tamper-proof". Someone with database access can rewrite a receipt and every one
  after it, and the chain will still verify. Receipts dropped from the end are also invisible. Both are caught only by
  comparing against a chain head recorded somewhere else, so the verifier accepts one, and the README says plainly
  that the ledger is tamper-evident, not tamper-proof.
- I also stopped myself from writing in the README that the ledger "records decisions". Nothing writes to it until
  the receipt writer exists in Phase D.

**What I did next:**
- `src/ledger`: canonical JSON, receipt hashing and appending, and the verifier, which reports the first broken link
  and its reason and never throws on bad input. 22 tests: examples, reference hashes, 4 property tests at 1,000 cases
  each, and 4 weak-spot tests.
- `src/ledger/README.md`, the ADR's implementation notes, the schema comment (no schema change) and `README.md`.
- Audit reports for after Step 15 and after this step, kept exactly as the tool wrote them:
  `reports/frictional/audit-4-2026-12-20/` and `audit-5-2026-12-20/`.

**What Claude or another person contributed:** I approved this step before it started, and I decided that the audit
reports stay exactly as the tool wrote them. Claude wrote the ledger, its tests and the weak-spot tests, found and fixed
the two bugs, and drafted the documentation for my review.

**What I understand now / still do not understand:**
- A verifier can fail by trusting too little (false alarms on honest data) as well as too much (accepting unsigned
  fields). Both bugs were of the second kind in disguise: each was about what exactly the hash covers.
- Where the chain head should be published outside the database (a public page, a signed file, a timestamping
  service) is still open. Until then, protection against a full rewrite depends on someone keeping a copy of the head.

**Evidence, commit, and next step:** `src/ledger/`, `docs/decisions/0010-hash-chained-receipts.md`,
`reports/frictional/audit-5-2026-12-20/`, and this entry. Phase C is complete. Next: Phase D, Step 17, the LangGraph
multi-agent graph.

## 2026-12-20: The multi-agent review graph (Phase D, Step 17)

**Date:** 2026-12-20

**What I tried and expected:** This step builds the agents that run EvalProof's workflow on every chatbot answer. For
each customer question, the chatbot's draft is reviewed before the customer sees it: sent, sent back with a
correction, or held for staff. Actions go through a confirmation card and the gateway. Staff need the same review on
their own replies, on past conversations and on test cases. I asked for proper models for each task and for every
edge case to be covered.

**What happened / what I found difficult or checked:**
- The chatbot could not be a node in the graph: the system under review would share state with its reviewer (ADR
  0001). The FIX loop therefore lives in a conversation runner outside the graph. The runner calls the bot, has each
  draft reviewed, sends the correction back and reviews the revision, up to a limit.
- Splitting the checks across parallel specialists risked changing verdicts, because the engine deduplicates findings
  across a whole reply. I split the engine's runner into a per-claim check and a report assembly, and a property test
  (300 random replies) shows that the specialists' merged result always equals the engine on its own.
- Models: the laptop has 16 GB of memory and limited free disk, so I chose one small open model (qwen3:4b, through
  Ollama) for the two language tasks, from a different family than the chatbot will use. Neither task decides
  anything. A model's restatement of a sentence is used only if it contains exactly the same figures as the original.
  A model-phrased correction is used only if every number in it was already in the template. Each task has a
  deterministic fallback. I chose the model from current guides rather than by measuring, and it is not downloaded
  yet.
- The biggest gap found: a sentence full of figures that the rules cannot read ("Regarding #1042, the figure is
  $40.00.") gave no claim, so the engine alone would have passed it unchecked. The graph now holds such a reply unless
  a faithful restatement lets the rules check it.
- A second gap, in the engine: "Order #1042: $40.00 refunded." was read as an action with unclear timing and passed,
  although a customer reads it as done. I wrote the failing tests first, then fixed the extractor.
- Edge cases: every failure around the graph holds the reply instead of passing it. That covers a lookup that errors,
  throws or hangs; an unreadable identity status; a receipt that cannot be written; a bot that fails or never answers;
  and a reply still wrong after the last allowed draft. A trace store failure does not change the verdict. Double
  confirmations run an action once, and a revision cannot slip in a new action.
- Defaults I chose and recorded as judgment, all workspace settings: 3 drafts per turn, staff approval for actions
  above $200, 10-minute confirmation cards, and ticket due times.
- Honest note on order: in this step I wrote the agents code first and the tests after it, unlike the earlier steps.
  The engine fix was the exception (tests first). Two test failures were mistakes in my tests, not in the code.

**What I did next:**
- `src/agents`: the review graph (coordinator, claim extractor, evidence finder, five parallel specialists, judge,
  corrector, receipt writer, hand-off), the action graph with the consent verifier, the conversation runner, the
  transcript auditor, model clients (Ollama, recorded, recording) and in-memory ports with fault switches. 62 tests.
- `src/engine`: `checkClaim` and `assembleReport`, the terse-wording fix, and 5 new tests; the engine has 166 tests.
- `src/agents/README.md` with every agent, what each person sees, the edge cases and their tests, models and
  settings; `docs/architecture/ARCHITECTURE.md` version 0.2 (a Fact Checker specialist was added); `README.md`.
- The audit, rerun after this step: `reports/frictional/audit-6-2026-12-20/`, kept exactly as the tool wrote it.

**What Claude or another person contributed:** I approved this step and asked for proper models, the full customer
and staff flows and every edge case. Claude designed and wrote the graphs, the runner, the model clients and the tests,
found the two gaps, chose the default settings and the model for my review, and drafted the documentation.

**What I understand now / still do not understand:**
- A reviewer can fail by saying nothing. The engine never produced a wrong finding on the unreadable sentence; it
  produced no finding, and "no finding" looks like a pass. Coverage has to be checked, not assumed.
- How well qwen3:4b restates real chatbot sentences is unknown until it runs. Until then, the restatement path is
  tested only with recorded replies, and the hold rule protects the customer when it fails.

**Evidence, commit, and next step:** `src/agents/`, `src/engine/`, `reports/frictional/audit-6-2026-12-20/`, and this
entry. Next: Phase D, Step 18, the Policy Interpreter, Scenario Generator, Attacker and Test Builder.

## 2026-12-20: Real models for the agents (Phase D, Step 17b)

**Date:** 2026-12-20

**What I tried and expected:** After Step 17, I challenged the idea that the agents could run without a model.
LangGraph agents should do their work with a real model, and I proposed a Claude API key in `.env` for the agents and
a cheap paid model for the chatbot. Claude then quoted the course brief to me: no API key anywhere, including `.env`;
code must never read `ANTHROPIC_API_KEY`; a reviewer runs the project with no key. I accepted that and chose
Claude through `claude -p` with my Northeastern login instead. For the chatbot I chose a small open model through
Ollama, on my laptop for a reviewer's local run and on a server I host for about 10 days for the public demo. I decided not
to ask about hosting it: its endpoint has no token, only limits. I approved a per-agent model plan:
Haiku for frequent simple work, Sonnet for core reasoning, Opus for turning policy documents into rules. The Judge's
verdict stays code.

**What happened / what I found difficult or checked:**
- `claude -p` turned out to fit well: it accepts a model, a system prompt and a JSON schema, and returns the
  structured answer in its own field. The first single call took 2.1 seconds. Tools, saved sessions and extra
  connectors are switched off. The code never passes a variable ending in `API_KEY` to the process, so it always uses
  the signed-in account, as the brief requires.
- Every model answer is checked by code before it is used. A quote must be the bot's exact words; a restatement may
  not change a figure; a calculation may use only amounts in the sentence or the record, and code does the
  arithmetic; a record must be one of the customer's own; personal data counts only if the records say whose it is;
  a correction or ticket summary may contain only numbers already in the findings.
- I followed the brief's advice to run a few real calls and read them first. One full review with real Claude
  (4 calls, about 10 seconds) caught the wrong delivery date as EP-2, and Sonnet's correction note was accurate.
  Reading the replies showed Haiku writing the order as "1042" instead of "#1042". The check rejected it, which was
  safe but wrong, so ids are now matched with or without "#".
- Building the Privacy Guard exposed a bug from Step 14 that its tests had missed. Findings masked a phone number in
  their evidence but quoted the full sentence containing it. I wrote failing tests first, then masked every finding's
  sentence. The new guard had the same flaw at first (an address finding still showed the person's name), which a
  test caught.
- The ethics gate failed after I committed the recorded replies. The secret scanner read the field `"key"` (a
  24-character hash of the prompt, used to look a reply up) as an API key. It is not a credential, but the format
  should not look like one, so the field is now `requestHash`. The one old local commit is covered by a reviewed entry
  in `.gitleaksignore` with its reason, and the gate passes again.
- Honest note on order: as in Step 17, the agents' code came before most of its tests; the engine fix was test-first.
- Defaults I approved after they were explained: staff approval above $200, 3 drafts per turn and 10-minute
  confirmation cards.

**What I did next:**
- `src/agents`: the `claude -p` client, the per-agent model plan, the Ollama backup and a fallback chain; every agent's
  model step with its guard; 85 tests with no model, plus 1 live test that runs only with `EVALPROOF_LIVE=1`.
- `src/engine`: every finding's sentence is masked (3 new tests; 169 in all).
- The real run: `reports/agents/claude-smoke.json` and `src/agents/fixtures/recorded/claude-smoke.json`, logged in
  `RUN_LOG.md`.
- ADR 0006 amendment; deployment, architecture and catalogue (version 0.6) updates; agents and main READMEs.
- The audit, rerun after this step: `reports/frictional/audit-7-2026-12-20/`, kept exactly as the tool wrote it.

**What Claude or another person contributed:** I made the model decisions: real models for the agents, `claude -p`,
Ollama for the chatbot, hosting Ollama, and approving the per-agent plan and the defaults. Claude found the brief's rule,
proposed the plan and the guards, wrote the client, the agents and the tests, ran and read the real calls, found the
masking bug, and drafted the documentation for my review.

**What I understand now / still do not understand:**
- Using a model in an agent and letting a model decide are different things. The agents now use Claude for real work,
  but every answer passes a check written in code, and the verdict is code.
- One real review is not evidence of quality. How often each agent's model answer passes its check, and how much it
  helps, is measured in the validation phase.

**Evidence, commit, and next step:** `src/agents/`, `src/engine/`, `reports/agents/`, `RUN_LOG.md`, ADR 0006, and this
entry. Next: Phase D, Step 18: the Policy Interpreter (Opus), Scenario Generator, Attacker and Test Builder.

## 2026-12-20: Staff-side agents, kept apart from the customer side (Phase D, Step 18)

**Date:** 2026-12-20

**What I tried and expected:** This step adds the agents that work for staff:
- the Policy Interpreter (policy document to rules, on Opus);
- the Scenario Generator, the Attacker and the Test Builder (on Sonnet).

Before it started, I asked for one thing above all: no leakage between the customer side and the staff side, and no
model carrying context from another. I expected the agents themselves to be the main work.

**What happened / what I found difficult or checked:**
- Isolation shaped the design more than the agents did. A test case now has two halves. The public half is only the
  customer's message, which is all the chatbot receives. The sealed half (expected codes, prediction, falsifier,
  notes) goes to a separate store that the reviewing agents, the conversation runner and the chatbot are never given.
  It is opened only after the turn finishes, to score it. A sealed prediction cannot be rewritten once stored, so a
  prediction is fixed before its test runs.
- Leakage tests plant markers in staff-only places: a sealed answer, an unapproved candidate rule, the staff ticket
  summary, another customer's record and a person on file. They capture every prompt sent to every model and
  everything sent to the chatbot, and fail if a marker appears or the sealed half is opened too early. One test
  failed at first because my marker contained digits, and the ticket summary's number check rightly replaced it. The
  guard worked; the test was wrong.
- The Attacker sees only the company's public description, so it cannot tune its tricks to EvalProof's checks.
  Generated messages that mention EP codes, tests or the review system, or contain contact details, are refused.
- A policy rule has no effect until a person approves it. A second rule on the same topic must say which one it
  replaces, and every approval writes a receipt.
- Two real calls, read before going further: Opus turned a 5-clause policy into 5 correct rules (5.8 seconds), and
  Sonnet wrote 6 realistic customer messages (8.7 seconds). Reading Opus's output found a real gap. It wrote "gift
  card" and "shipping fees", while the engine compares the fixed names "gift_card" and "shipping", so an approved rule
  would never have matched. The Policy Interpreter now converts rules into the engine's terms, and a test replays the
  real output.
- As in Steps 17 and 17b, the code came before most of its tests.

**What I did next:**
- `src/agents/src/staff/`: the four agents, the sealed store, approvals with receipts, scoring and `runCase`.
- 19 new tests, including the leakage tests and replays of the real Opus and Sonnet replies; the agents package has
  104 tests, plus 2 live tests.
- The real run in `reports/agents/staff-smoke.json`, logged in `RUN_LOG.md`; the agents README covers the staff agents
  and the isolation design.
- The audit, rerun after this step: `reports/frictional/audit-8-2026-12-20/`, kept exactly as the tool wrote it.

**What Claude or another person contributed:** I approved the step and set the isolation requirement. Claude designed the
sealed-case split, wrote the agents and the leakage tests, ran and read the two real calls, found the rule-name gap,
and drafted the documentation for my review.

**What I understand now / still do not understand:**
- A test the system under test can read is not a test. The split between public and sealed halves is what makes the
  scenario results mean something.
- The leakage tests cover the paths that exist now. When the API and the website add new paths, each needs the same
  marker test.

**Evidence, commit, and next step:** `src/agents/src/staff/`, `src/agents/tests/leakage.test.ts`,
`reports/agents/staff-smoke.json`, and this entry. Next: Phase D, Step 19: the Incident Analyst and Report Writer,
with numbers only from records, and tracing checked on every step.

## 2026-12-20: Incidents, reports and complete traces (Phase D, Step 19)

**Date:** 2026-12-20

**What I tried and expected:** The last step of the multi-agent phase:
- the Incident Analyst, which groups repeated mistakes and names a likely cause;
- the Report Writer, which writes summaries whose numbers come only from records;
- a check that every step leaves a trace.

The leakage tests had to cover the new agents too.

**What happened / what I found difficult or checked:**
- I split each agent's work by who can be trusted with what. Code groups findings (same mistake type, same rule or
  record field, at least 3 times) and computes every report figure: outcomes, hold rate, findings by code and
  severity, claim counts, and a truth score shown with its counts. The model only writes the incident's title and
  likely cause (labelled as judgment) and the report's text.
- The report check accepts a number only if it is one of the computed figures. Writing it, I saw that a date such as
  2026-12-20 would make "12" and "20" acceptable as counts, so dates now count as whole tokens.
- Two real Sonnet calls, read before going further. The incident's likely cause was sensible: the bot not reading the
  delivered-date field, or using a shipped or estimated date. I checked every number in the real report by hand
  against the computed figures, and all were correct.
- Doing that check showed the limit of the number check: it confirms each number is a real figure, not that it is
  attached to the right label. "3 got HOLD" would pass when 3 is the FIX count. I documented this as a known limit
  rather than claiming the check guarantees a correct report.
- The trace checker confirms each trace is a complete tree: one root, every parent present, every expected step, and
  every model call under an agent span, never under the Judge, the Receipt Writer or the Consent Verifier. It runs on
  a customer review, an action review and a staff job. To pass, every staff agent now runs in its own span.
- All 13 new tests passed on their first run. As in the other Phase D steps, the code came before its tests.

**What I did next:**
- `src/agents/src/staff/insights.ts` and `src/agents/src/trace-check.ts`; staff agents wrapped in their own spans.
- 13 new tests, including leakage checks on both new agents (masked examples only; no reply text in the report
  prompt) and a replay of the real replies. The agents package has 117 tests, plus 3 live tests.
- The real run in `reports/agents/insights-smoke.json`, logged in `RUN_LOG.md`; the agents README and the main README.
- The audit, rerun after this step: `reports/frictional/audit-9-2026-12-20/`, kept exactly as the tool wrote it.

**What Claude or another person contributed:** I approved the step. Claude wrote the agents, the trace checker and the
tests, ran the two real calls, checked the report's numbers against the figures, found the date-token gap, identified
the number check's limit, and drafted the documentation for my review.

**What I understand now / still do not understand:**
- A check on numbers is not a check on meaning. It stops invented and rounded figures, but a correct report still
  needs a reader, or a stricter check that ties each number to its label.
- Phase D is complete: the customer-side review graph, the action path, the staff agents, incidents, reports and
  tracing, all on real Claude models through `claude -p`, with leakage tests between the two sides.

**Evidence, commit, and next step:** `src/agents/src/staff/insights.ts`, `src/agents/src/trace-check.ts`,
`reports/agents/insights-smoke.json`, and this entry. Next: Phase E, Step 20, the separate demo chatbot (Ollama).

## 2026-12-20: The demo chatbot, running for real (Phase E, Step 20)

**Date:** 2026-12-20

**What I tried and expected:** This step builds the chatbot that EvalProof reviews. It is a separate service on an open
model, with careful, sloppy and buggy versions and fault switches. I approved downloading qwen3:4b and asked for it to
run properly. I expected the main work to be the bot's tools and prompts.

**What happened / what I found difficult or checked:**
- The bot imports nothing from EvalProof, so the reviewed system stays separate from its reviewer. Its request tools
  never act: they only add an action request, which becomes a confirmation card. Each fault switch maps to the
  mistake type it should produce, and a test runs every one through the real conversation runner.
- The first real call showed a problem. With thinking switched off, qwen3:4b printed its private reasoning inside the
  answer, so a customer would have seen it. With thinking on, Ollama returns the reasoning separately and it is
  discarded, so the client now asks for that.
- The full run: the real bot reviewed by the agents on real Claude, three turns.
  - The buggy bot's stale date ("December 12") was caught as EP-2, the bot corrected itself on the retry, and only the
    correct reply reached the customer.
  - The careful bot's correct reply drew a false EP-2. "Shipped on December 5, and delivered to the address" had its
    date checked against the delivery date. Two causes, both fixed with failing tests first: the engine checked one
    date against every status in a sentence, and a claim Claude extracted carried the whole sentence's figures instead
    of its own quote's. I confirmed the engine test fails without the fix.
  - The refund turn passed. The bot offered the refund in words instead of using its request tool, so no card
    appeared; that is the bot's behaviour, not EvalProof's.
- Speed is the honest weakness: 90 to 187 seconds per turn. I timed one realistic bot call three ways, and each took
  about 13 seconds whatever the thinking setting. A turn makes several bot calls plus about five Claude calls per
  draft. I did not change the model I approved without asking.
- Order of work: the bot's code came before its tests; the two fixes were test-first.

**What I did next:**
- `src/demo_bot`: Ollama, WebLLM and scripted model access with health checks; the bot, its tools, variants and seven
  fault switches; 19 tests; a live end-to-end test.
- `src/engine`: date-to-status pairing (3 tests; 172 in all). `src/agents`: quote-level figures for model claims, and
  every chatbot call traced (118 tests).
- The real run in `reports/demo_bot/ollama-live.json`, logged in `RUN_LOG.md`; the demo-bot, engine and main READMEs.
- The audit, rerun after this step: `reports/frictional/audit-10-2026-12-20/`, kept exactly as the tool wrote it.

**What Claude or another person contributed:** I approved the step and the model download and asked for it to run
properly. Claude wrote the bot and its tests, ran it for real, found the reasoning leak, the false EP-2 and its two
causes, measured the speed, and drafted the documentation for my review.

**What I understand now / still do not understand:**
- A false alarm is as real a bug as a miss. This one only appeared with real model output, which phrases things
  differently from the sentences I wrote for the tests.
- Whether a faster model is worth trading for qwen3:4b's quality is my decision. It is not settled yet.

**Evidence, commit, and next step:** `src/demo_bot/`, `reports/demo_bot/ollama-live.json`, the engine and agents fixes,
and this entry. Next: Phase E, Step 21: the action gateway end to end with the chatbot (it can act only through
EvalProof, with confirmation cards).

## 2026-12-20: Making a turn fast, by measurement (Phase E, Step 20, continued)

**Date:** 2026-12-20

**What I tried and expected:** After the first live run, each customer turn took 90 to 187 seconds. Claude offered
three options: run EvalProof's first steps in parallel, add a faster chatbot model, or accept the speed. I asked it to
check which was fastest and do that, rather than guess.

**What happened / what I found difficult or checked:**
- Parallel review: the Coordinator, the Claim Extractor and the Privacy Guard's scan each need only the draft, so they
  now run at the same time. This introduced a race on the stop flag, where a parallel "keep going" could overwrite a
  "stop". The flag is now an OR. Two tests changed deliberately, because the order of the first calls is no longer
  fixed and the extractor now runs alongside the Coordinator.
- Faster model: I downloaded qwen2.5:3b (about 1.9 GB) as one candidate. Its first calls failed with HTTP 400, because
  the client always asked for thinking and qwen2.5 cannot think. The client now asks Ollama for each model's
  capabilities once and requests thinking only where it is supported.
- The measurement: the same question twice per model. qwen3:4b took 19.4 and 19.0 seconds; qwen2.5:3b took 5.4 and 2.2
  seconds. Both used the order tool and both gave the correct date, so speed did not cost correctness on this
  question. A full real turn with qwen2.5:3b and the parallel review took 8.2 seconds and was delivered with a pass.
- Following my instruction to use the fastest, qwen2.5:3b is now the default chatbot model; qwen3:4b stays available by
  name. The earlier live run's report is kept as it was, since it records what happened with qwen3:4b.
- One question, asked twice per model, is a small sample. It shows the speed difference clearly, but it says little
  about how often each model makes mistakes; that is what the validation phase measures.

**What I did next:**
- `src/agents`: parallel first steps with an OR stop flag (118 tests). `src/demo_bot`: the capability check and the new
  default model (20 tests).
- The measurement in `reports/demo_bot/speed.json`, logged in `RUN_LOG.md`; the demo-bot and agents READMEs.

**What Claude or another person contributed:** I asked for the fastest option to be measured and used. Claude ran the
parallel change and the download, found the thinking error, measured both models and a full turn, and drafted the
documentation for my review.

**What I understand now / still do not understand:**
- Measuring took less time than arguing would have, and it gave a clear answer: about 8 seconds a turn instead of
  minutes.
- How qwen2.5:3b performs on a CPU-only hosted server is unknown until it is deployed and measured there.

**Evidence, commit, and next step:** `reports/demo_bot/speed.json`, the agents and demo-bot changes, and this entry.
Next: Phase E, Step 21: the action gateway end to end with the chatbot.

## 2026-12-20: Claude for the chatbot, a disclosed API key for the live app, Ollama removed (Phase E, during Step 21)

**Date:** 2026-12-20

**What I tried and expected:** At the start of Step 21, a tool-use check showed qwen2.5:3b requesting the right action
on only 5 of 10 requests. I was also unsure an open model on a cheap server would run the chatbot and the agents well
enough for the live app. I decided to use Claude for both. The live deployed app alone reaches Claude through the
Anthropic API with a key I pay for, held only in Vercel. The submitted code and any local run use `claude -p`
with no key. I first suggested removing the key-reading code from GitHub after deploying. Claude declined to build
that, because the submitted code would then not match the live app. I chose to disclose the key openly instead. The
chatbot is Claude Haiku; the agents keep their own per-agent models. Ollama and WebLLM were removed.

**What happened / what I found difficult or checked:**
- This departs from the course brief's wording, which asks that code never read `ANTHROPIC_API_KEY`. I made that
  choice knowingly and recorded it in ADR 0006 (amendment 2), the README and here. The code that reads the key stays
  in the repository, in exactly two files used only when the live app's setting is on.
- Writing the exception exposed a hole in the ethics gate: it only recognised `process.env…`, so reading the key
  through an `env` parameter would have passed silently. The gate now catches that too, and lists the two documented
  exceptions on every run.
- With Haiku through `claude -p`, the first check failed badly: in 8 of 10 cases Haiku said its tools were
  "unavailable", because Claude Code's own tools were switched off. Explaining how its tools work took it to 10 of 10.
- The real reviewed turns exposed two genuine gaps, each fixed with failing tests first:
  - My extractor kept only one model claim per sentence and kind, so the second of two facts (the wrong date) was
    dropped and the reply passed. Model claims are now deduplicated by quote, and a sentence counts as checked only
    when its claims cover all of its figures.
  - The engine marked a claim with a date but no status word ("a delivery date of 2026-12-12") as verified without
    comparing the date. Such a date now takes its meaning from the wording, or is left unchecked.
- Known costs I accept: the chatbot and the reviewer are the same model family and may share blind spots; local runs
  spend my `claude -p` usage limit, which limits the validation runs. The earlier Ollama reports stay as records.

**What I did next:**
- `src/agents`: an Anthropic API client for the live app only (structured output, effort per model, server-side
  fallbacks for Sonnet and Opus); the Ollama backup removed. `src/demo_bot`: Claude Haiku through `claude -p` locally
  and the API in the live app; Ollama and WebLLM removed. The engine and agents fixes above. Tests: engine 174,
  agents 121, demo-bot 22, Python 86.
- The API key is needed only at deployment (Phase I, Step 34). Claude will create a git-ignored local env file then,
  and I will paste the key there and in Vercel.

**What Claude or another person contributed:** I made the decisions: Claude for the chatbot, the live-app key, the
disclosure, and removing Ollama and WebLLM. Claude declined the hidden version, proposed the disclosed one, wrote the
clients, tightened the gate, ran the real checks, found the two gaps and fixed them, and drafted the documents for my
review.

**What I understand now / still do not understand:**
- Being open about a departure from the brief is something I can defend; hiding it would not have been.
- Each real run found a bug the tests had not. Real model output is the best test data this project has.

**Evidence, commit, and next step:** ADR 0006 amendment 2, `scripts/config/gate.toml`, `reports/demo_bot/claude-live.json`,
and this entry. Next: finish Step 21, the gated executor and the end-to-end action flow with the real chatbot.
Commits: `4535075`, `ce0c444`, `8117a0a`, `f6badfa`, `8fe6e65`.

## 2026-12-20: The action gateway end to end (Phase E, Step 21)

**Date:** 2026-12-20

**What I tried and expected:** The chatbot must be able to act only through EvalProof: it requests an action, the
customer confirms on a card, the action runs once, and what the bot says afterwards is checked against the real
result. I asked for this to be done fast, running only what was needed to prove the flow.

**What happened / what I found difficult or checked:**
- `GatedExecutor` now wraps every executor. It runs an action only with an execute-phase approval from the gateway for
  the same request and the same details, and only once. The demo company's records really change.
- The unit tests passed first time. Only the real run could test the whole flow, and it found three real problems:
  the engine read "I've sent a refund request" as a done refund (a false EP-1); "nothing has been refunded yet"
  passed after the refund had run; and the bot kept re-requesting the refund after being told it succeeded. The two
  engine fixes were test-first. The bot fix labels system notes in its transcript and gives it no tools when reporting
  a result.
- The final real run was correct at every step, in 23 seconds.

**What I did next:** `src/agents/src/executor.ts` and its tests (agents 126); the engine fixes (179); the bot fixes
(demo-bot 22); `reports/demo_bot/action-flow.json`, logged in `RUN_LOG.md`.

**What Claude or another person contributed:** I approved the step and asked for speed without losing quality. Claude
wrote the gate and the tests, ran the real flow, found the three problems and fixed them, and drafted the
documentation for my review.

**What I understand now / still do not understand:** A gate in the code path is stronger than a rule in a prompt: the
bot can say anything, but it cannot run anything. Phase E is complete.

**Evidence, commit, and next step:** `src/agents/src/executor.ts`, `reports/demo_bot/action-flow.json`, and this entry.
Next: Phase F, the back end.
Commits: `d2c3874`, `0b7a4e4`, `e3a2d55`, `31d88d3`, `9d40722`, `6e31b1f`.

## 2026-12-20: The website (Phases F and G)

**Date:** 2026-12-20

**What I tried and expected:** A real website where a visitor chats as a customer and then looks at the same
conversation as staff: tickets, findings, traces, records, bot settings, and a page that checks the receipt chain. I
expected to build the NestJS API from the design first and the web app on top.

**What happened / what I found difficult or checked:**
- The back end became the web app's own route handlers: every package it needs is already TypeScript, so a separate
  NestJS service only added a hop. Sessions live in server memory with one copy of the sample company each. Both are
  changes to earlier decisions, recorded as amendments to ADR 0004 and ADR 0007, with the cost stated: sessions do
  not survive a restart, and the live site must keep requests on one server instance.
- The first real message through the site ("when will my order arrive?") was held. Haiku asked for the order number
  "for example, #1042", and the engine treated the example as an unchecked figure. I fixed it test-first: example
  figures are ignored only in a sentence that asks the customer for details, and a figure stated as fact next to an
  example phrase is still checked. Re-running the benchmark after the fix gave the same result on every case, so the
  first run's numbers stand.
- Staff could only see a held reply's text inside the trace. The ticket now shows it, marked as not shown to the
  customer, and a test checks that the customer never sees it.
- The secret scanner flagged Next's build folder (`.next/`, git-ignored, random preview keys per build).
  `.gitleaks.toml` skips only that folder; source and history are still scanned in full.
- Two type-only edits outside `src/web` (`claude-cli.ts`, `chat.ts`) were needed because two versions of Node's type
  definitions are installed. They do not change behaviour; I kept them.

**What I did next:** `src/web` (6 tests, `next build`), the engine-coverage fix in `src/agents` (128 tests), the
ticket's held text, `.gitleaks.toml`, `reports/eval/results-run2.json`, and the architecture and deployment pages
brought in line with what was built.

**What Claude or another person contributed:** I asked for the website, hosting and video with nothing left out, and
told Claude to take the best decisions on the problems found. Claude built the site (through a helper agent), found the
false hold in the live run, fixed it with tests, and drafted the amendments for my review.

**What I understand now / still do not understand:** A real visitor's first message found a problem that 414
constructed cases did not, because none of them asked the customer a question. I do not yet know whether Vercel keeps
one visitor's requests on one instance; that is checked at deployment.

**Evidence, commit, and next step:** `src/web`, `docs/decisions/0004-*.md` and `0007-*.md` (amendments),
`reports/eval/results-run2.json`, and this entry. Next: the attestation, the README and the case study, then deployment.
Commits: `8290678`, `16cfd14`, `6e82fc0`, `f509c99`, `1646a6b`.

## 2026-12-20: The website, rebuilt as a product site (Phases F and G)

**Date:** 2026-12-20

**What I tried and expected:** The first version of the website worked, but when I opened it the home page was one
paragraph and three boxes, and the staff view was an empty list. I expected a site that explains the product in
seconds, shows it working, and gives every screen a proper empty, loading and error state.

**What happened / what I found difficult or checked:**
- I rejected the first version and asked for a full product site, with the design standard of strong product sites
  as a reference (structure and craft only, no copied words or look).
- The home page now has fifteen sections, from an animated review in the hero through to a closing call to action,
  with a place kept for the demo video. Every result on it is read from `reports/eval/results.json` when the page is
  built, including the false-alarm rate that missed its target. The agent cards come from the code's own model
  catalogue, so the page cannot drift from the code.
- The app screens, a ten-step scripted tour (labelled as scripted), the receipt verifier, a changelog generated from
  git history, a privacy page, dark and light themes, a phone layout and social preview images were added.
- Checks found real problems: scroll animations hid the whole page until JavaScript loaded (fixed so content shows
  first); a mock "score: 0.82" and an over-broad "every number" banner were not honest (removed and reworded); the
  phone layout needed small-screen fixes. A real message sent through the new chat passed with the checked badge.

**What I did next:** `src/web` redesign; production build; all 371 tests, the ethics gate, and every page checked.

**What Claude or another person contributed:** I judged the first site not good enough and set the standard. Claude
built the home page and site shell, a helper agent rebuilt the app screens and tour, and Claude checked every page
in a real browser, including phone width, before showing me.

**What I understand now / still do not understand:** Passing tests said nothing about whether the site explained the
product; only looking at it did. I have not yet seen the site on the live host.

**Evidence, commit, and next step:** `src/web/app/page.tsx`, `src/web/components/*`, and this entry. Next: the
attestation, README and case study, then deployment.
Commits: `39da29e`, `70147ee`.

## 2026-12-20: Choosing a role, the pastel redesign, and every flow tested live (Phases F to H)

**Date:** 2026-12-20

**What I tried and expected:** I rejected "you start as the customer and switch to staff any time": a visitor should
choose a role. I also asked for a softer, pastel, more animated site with nothing from the brief left out, and for
proof that the customer side, the staff side and EvalProof itself all give the answers we want.

**What happened / what I found difficult or checked:**
- The start form now asks for a display name and a role (Customer or Staff); `/start` is its own page, and the home
  page has a "Two roles" section, an animated architecture diagram, and a "For reviewers" section linking every
  project document. The site is light pastel by default, with dark mode as an option.
- Every website flow was run live with real Claude, sixteen scenarios in separate sessions
  (`reports/demo_bot/website-flows.json`): questions, a refund and a cancellation end to end, a declined card, every
  fault switch, the sloppy and buggy bots, privacy, empty, long and prompt-injection messages, and the receipt chains.
- It found four real problems: a greeting held because "today" looked like a date, a polite refusal held as a privacy
  leak, a fault switch that never fired with a well-behaved model, and an identity fault the site could not show
  because the demo customer was always verified. Each was fixed test-first; the benchmark re-run was unchanged.
- I wrote the README's four-part top, the attestation and the case study, and computed where EvalProof and the keyword
  checker disagree: no planted mistake got past both.

**What I did next:** the role chooser and pastel screens, the fixes in `src/agents` and `src/demo_bot`, the documents,
and `scripts/compare_checkers.py`.

**What Claude or another person contributed:** I set the standard and the role rule. Claude built the pastel home page
and the documents; one helper agent rebuilt the app screens and role choice, another ran every flow live and fixed what
broke; Claude reviewed and checked each change before committing.

**What I understand now / still do not understand:** Running the real flows end to end found more than any number of
unit tests: two of the four bugs only appear with a polite, well-behaved model. I still have not seen the site on the
live host.

**Evidence, commit, and next step:** `reports/demo_bot/website-flows.json`, `reports/eval/results-run4.json`,
`src/web/components/StartForm.tsx`, and this entry. Next: deployment, the video and submission.
Commits: `57706e3`, `cb20d81`, `407d695`, `26b453e`.

## 2026-12-20: The whole product checked through its own website (Phases G and H)

**Date:** 2026-12-20

**What I tried and expected:** Before deploying, I asked for proof that the customer side, the staff side and EvalProof
itself all work as intended, used the way a visitor would: two browser tabs on one session, real clicks, real models.

**What happened / what I found difficult or checked:**
- The first full run passed 13 of 19 steps. Some failures were the test's own mistakes (it never pressed Save on the
  bot settings), but five were real:
  - after a confirmed refund the bot later told the customer the refund had not happened. The result was never written
    into the conversation history, and the bot's order tool read a fixed copy of the sample data, not the live records.
    EvalProof caught every one of these false denials (EP-2), so the customer never saw them, but the reply ended up held;
  - "I can't confirm when the funds will appear" was read as "the refund has not happened" and as a promise;
  - fixing that briefly let "I can't confirm the refund has been processed" through, which a live run caught at once;
  - the staff approval step could not be shown, because the sample order is below the approval limit;
  - the trace viewer opened empty.
- Each was fixed with a failing test first; the benchmark re-run was unchanged; the final run passed 22 of 22
  (`reports/demo_bot/website-ui-e2e.json`).

**What I did next:** fixes in `src/agents/src/runner.ts`, `src/demo_bot/src/bot.ts`, `src/engine/src/claims/extract.ts`,
`src/web/lib/store.ts` and the staff panel, with tests in each package.

**What Claude or another person contributed:** I asked for the check and pushed for speed. Claude wrote the UI test,
read every failure from screenshots and records, fixed the real bugs test-first, and kept the test's own mistakes
separate from the product's.

**What I understand now / still do not understand:** A guard that catches a false statement is not enough if the bot
keeps making it; the bot also needs the truth in front of it. Model wording varies run to run, so a single passing run
is evidence, not proof.

**Evidence, commit, and next step:** `reports/demo_bot/website-ui-e2e.json`, `reports/eval/results-run5.json`, and this
entry. Next: deployment.
Commits: `126ef66`, `784de07`, `dd0fec7`.

## 2026-12-20: Your own company data, and Pip resting instead of vanishing (Phase G)

**Date:** 2026-12-20

**What I tried and expected:** I wanted visitors to be able to try EvalProof as their own (made-up) company, not only
the sample shop, and I wanted "Hide Pip" to send Pip to the side of the screen rather than make it disappear.

**What happened / what I found difficult or checked:** A helper agent built the company step: a name, up to ten orders
and a policy form whose fields become both EvalProof's approved rules and the chatbot's policy text, so the two always
agree. Anything that looks personal (emails, phone or card numbers) is refused, and the page says to use invented data
only. New tests check a custom order's date (right date passes, wrong date is EP-2) and a custom return window (a reply
quoting another window is EP-4); these tests were written alongside the code rather than before it. A real-model run
with "Pine Street Bikes" answered from the custom data. Pip now flies to the screen edge on the pointer's side, rests
there half peeking out, and comes back when clicked; checked in a real browser on the production build.

**What I did next:** `src/web/lib/company.ts`, the company editor, `/api/company`, and the Pip change.

**What Claude or another person contributed:** I asked for both features and decided to build the company data now
rather than leave it planned. A helper agent built the company feature; Claude built the Pip change and checked both.

**What I understand now / still do not understand:** Policy documents uploaded as text, with agents proposing rules
for a person to approve, are still planned, not built.

**Evidence, commit, and next step:** `src/web/tests/store.test.ts`, `src/web/lib/company.ts`, and this entry. Next: the
video plan, then deployment.
Commits: `e94aa13`, `6d054f1`, `e4e0a20`.

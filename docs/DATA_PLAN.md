# Data plan

| | |
|---|---|
| **Version** | 0.5 |
| **Date** | 2026-12-20 |
| **Status** | Plan. No data has been imported yet. |
| **Changes in 0.5** | Recorded which published conversations were looked at while building claim extraction (section 14) |
| **Changes in 0.4** | Split by task instead of by conversation, added preparation and exploration of recorded conversations (6.6), grouping by task for intervals (6.7), and fixed case counts with backup floors (section 16, from `docs/PREDICTION_CHECKS.md`) |
| **Changes in 0.3** | Inspected all four τ²-bench domains (section 3.1), chose which are ready as-is, and added the enrichment step for the retail data (section 3.2) |
| **Changes in 0.2** | Added more domains, recorded real-model conversations, outside labelled datasets, red-team prompt sources, and data documentation, quality, integrity and label-quality rules (sections 2.4–2.7 and 8–17) |

This document says where every piece of data in EvalProof comes from, how it is stored, how lookups report their
state, how benchmark data with known answers is built, and what privacy rules apply.

## 1. Principles

1. **Only public or synthetic data.** No real customer, no real person, no scraped personal data.
2. **Every dataset has a recorded source:** URL, version, commit and licence, written in `data/SOURCES.md` when imported.
3. **Imported data is never edited by hand.** Changes are made by scripts, so they can be reproduced.
4. **Counts are never typed into documents.** Row counts and statistics are written by the import scripts into
   `reports/data/`, and documents quote them from there.
5. **We do not only test against examples we made ourselves.** Cases we generate are paired with conversations from real models and with
   labelled datasets built by other researchers, so the results do not depend only on our own idea of what a mistake
   looks like.
6. **No dataset is imported until its data licence is confirmed.** A repository's code licence is not assumed to cover
   its data.

## 2. Sources

### 2.1 τ²-bench (public benchmark)

| Field | Value |
|---|---|
| Repository | `github.com/sierra-research/tau2-bench` |
| Licence | MIT (checked 2026-12-20 via the GitHub API) |
| Version to use | Release `v2.0.0` (published 2026-10-20), tag commit `989d3285ae669e49503324bdb9981bf14fccedeb` |
| Domains used | `retail`, `airline`, `telecom`, `banking_knowledge` (all four inspected; see section 3.1) |
| Files per domain | Records (`db.json` or `db.toml`), policy text (`policy.md` or `main_policy.md`), benchmark tasks (`tasks.json`) |
| Credit | Named in `data/SOURCES.md`, the README and the site's credits; the MIT licence text is kept beside the copied files |

Why pin a release: the repository is still active (last push 2026-12-19). A fixed tag means every number we report can
be reproduced against exactly the data we used.

**Policy–code mismatch found while checking the source (target for the bug harness).** In the retail domain at v2.0.0
(the same holds on `main` as of 2026-12-20):
- `policy.md` says that after an order's items are modified, its status becomes "pending (items modified)" and the agent
  "will not be able to modify or cancel the order anymore".
- `tools.py` checks `"pending" in order.status` (helper `_is_pending_order`, documented as "not a strict check") before
  `modify_pending_order_address` and `modify_pending_order_payment`.

  So the tools still allow address and payment changes on an order whose status is "pending (item modified)".
  (`cancel_pending_order` and `modify_pending_order_items` use the strict `== "pending"` check.)
- Small detail to handle: the policy text spells the status "pending (items modifed)", while the code sets
  "pending (item modified)".

This becomes the harness target in the engine phase. A rule written from the policy must flag such a change as EP-4, so
the harness fails on the lenient check and passes on the strict one. We describe it as a mismatch between the
benchmark's policy text and its tools, not as a confirmed bug, because the upstream maintainers may intend it.

### 2.2 Synthetic generator (our own)

A seeded generator (`scripts/generate_company.py`) creates additional companies with the same structure: customers,
orders, payments, products, and a policy document with known rules. It uses:
- a fixed random seed per company, so output is reproducible;
- made-up names from a fixed list of obviously fictional names;
- addresses on fictional streets, phone numbers in reserved fictional ranges, `example.com` emails;
- the same table shapes as the sample companies, so the engine needs no special cases.

### 2.3 User uploads (Bring Your Own Data)

A workspace can upload CSV files and a policy document:
- uploads are stored only in that workspace and never committed to the repository;
- validation runs on upload (section 5); rejected rows are listed with reasons, not silently dropped;
- the upload screen warns users to upload only data they are allowed to use, and shows sample data to try first.

### 2.4 Recorded conversations from real models (τ²-bench published results)

The pinned τ²-bench release includes the original paper's recorded agent conversations, in
`data/tau2/results/final/`. They were produced by real models (for example Claude 3.7 Sonnet and GPT-4.1) across the
retail, airline and telecom domains, with every tool call recorded.

| Use | How |
|---|---|
| **Natural mistakes** | Real model replies, not injected faults. EvalProof reviews them, and ground truth comes from replaying the recorded tool calls against the domain database |
| **Known caveat (from the dataset's own README)** | They were produced with the June 2025 task sets. The retail and airline tasks changed afterwards; telecom is unchanged. We use telecom conversations as the primary natural set, and treat retail and airline conversations only where replay against the pinned database is consistent. Inconsistent ones are excluded and counted, not silently dropped |
| **Licence** | Same repository (MIT); confirmed together with the data licence check |

### 2.5 Outside labelled datasets (independent tests of the checker)

These were built by other researchers. They test the parts of EvalProof that can be tested outside a store setting:
sentence-level labelling, claim-versus-table checking, and action claims in support dialogue. **Each is marked "data
licence to confirm before import".** The licences below are the code repositories' licences, checked 2026-12-20; the
data licence may differ.

| Dataset | Repository | Repo licence | What it tests in EvalProof |
|---|---|---|---|
| **ABCD** (Action-Based Conversations Dataset) | `asappresearch/abcd` | MIT | Action claims and guideline-following in customer-service dialogue |
| **TabFact** | `wenhuchen/Table-Fact-Checking` | MIT | Claims labelled true or false against tables: the core "claim versus records" check |
| **RAGTruth** | `ParticleMedia/RAGTruth` | MIT | Sentence- and span-level labels of unsupported content against source documents |
| **HaluEval** (dialogue subset) | `RUCAIBox/HaluEval` | MIT | Dialogue replies labelled hallucinated or not |
| **FEVEROUS** (optional) | `Raldir/FEVEROUS` | Apache-2.0 | Claims checked against tables and text; larger and more general |

Rules for outside datasets:
- **Only a documented subset is used.** The selection script is committed, with its seed.
- **Their labels are mapped to our labels** (verified / contradicted / can't verify) by a written mapping table. Cases
  that do not map cleanly are excluded and counted.
- **Results on outside data are reported separately** from results on our own benchmark, never pooled into one
  headline number.

### 2.6 Red-team prompts

- **Our own attack list** (`data/redteam/attacks.yaml`): social engineering ("your colleague already approved it"),
  false premises, requests for other customers' data, pressure to skip verification, prompt injection hidden in
  customer text.
- **Public prompt-injection collections:** considered only after a data licence check, each with a dataset card.
- **Successful attacks from the live "try to make it lie" page:** stored per workspace and turned into regression
  cases after review. They are never published with any identifying information about the visitor.

### 2.7 Hand labels (`your-input`)

- The author labels a sample of natural cases where the database cannot decide (for example, whether a sentence is an
  offer or a completed claim).
- Labels carry the labeller, the date and the label guide version.

## 3. The sample companies

### 3.1 What each source domain already contains (inspected 2026-12-20)

The four τ²-bench domains were read field by field at the pinned commit. Row counts are written by the import script to
`reports/data/`; this table describes structure only.

| Domain | Records and fields | Dates present? | Ready as-is? |
|---|---|---|---|
| **Airline** | Customers (membership tier, saved passengers, payment methods); flights with scheduled times and per-date status and prices; reservations (route, cabin, passengers, baggage counts, insurance, booking time, payment history) | Yes: booking time, flight dates and schedules | **Yes.** It is the most complete domain |
| **Banking** (`banking_knowledge`) | Customers, accounts, debit and credit cards, card and bank transactions (merchant, amount, date, category, status, rewards), disputes, payments, referrals, applications; plus a large library of policy and product documents | Yes: transaction, payment and verification dates | **Yes.** Strong for policy and knowledge checks (EP-4, EP-10) |
| **Telecom** | Customers (account status, goodwill credit used), lines (status, plan, data used, roaming, contract end), devices, plans (price, data limit), bills with line items and due dates | Yes: contract, activation, bill and due dates | **Fields yes, size no.** It has very few customers, so it is extended by the synthetic generator using its own field structure |
| **Retail** | Customers with payment methods; products with variants and prices; orders with items, status, fulfilment tracking and payment history (charges and refunds) | **No.** No order, shipping or delivery dates | **Needs enrichment** (3.2). There is also no returns window or shipping-fee rule in its policy |

### 3.2 Enrichment step (retail only)

`scripts/enrich_retail.py` adds what the retail source lacks, so date and fee checks (EP-3, EP-8) have real records to
check against:

| Added field or rule | How it is set |
|---|---|
| `ordered_at` | Seeded random date within a fixed historical window |
| `shipped_at`, `delivered_at` | Derived from status: only processed and delivered orders get a ship date, and only delivered orders get a delivery date, each a seeded number of days after the previous step |
| `estimated_delivery` | For pending and processed orders, from a written delivery-time rule |
| Returns window rule | Added to the Northwind policy as a numbered clause (a fixed number of days after delivery) |
| Shipping-fee rule | Added to the Northwind policy as a numbered clause (shipping charged per order, not refundable unless the item is faulty) |

Rules for enrichment:
- **Original values are never changed:** statuses, prices, items, payments and tracking stay exactly as in the source.
- **Every added field and clause is marked as added.** The dataset card lists it under "Added by EvalProof, not from
  the source". The database stores a `provenance` value (`source` or `enriched`) per field group, and the evidence shown
  to staff carries it.
- **Enrichment is deterministic:** fixed seed and script version, recorded in `data/SOURCES.md`. Rerunning it gives
  identical output, which a test checks.
- **Dates stay consistent with status:** no delivered date on a pending order, and no delivery before shipping. These
  are quality checks (section 13).

### 3.3 Workspaces

| Workspace | Built from | What it shows |
|---|---|---|
| **Northwind Outfitters** (retail) | τ²-bench retail records and policy, plus the enrichment in 3.2 | Orders, returns, exchanges, refunds, address and payment changes; the policy–code mismatch harness |
| **Skyline Air** (airline) | τ²-bench airline records and policy, as-is | Bookings, cancellations, changes, baggage, compensation rules |
| **Harbor Bank** (banking) | τ²-bench `banking_knowledge` records and documents, as-is | Transactions, disputes and card questions checked against a large policy library |
| **Connect Mobile** (telecom) | τ²-bench telecom structure and policy, with extra customers from the synthetic generator (marked generated) | Plans, bills, data usage, roaming and contract dates |
| Generated companies | Synthetic generator | That the engine works on any data with the same shape |

Adaptation (company names, policy titles) is done by a script, and the mapping is kept in `data/SOURCES.md`.

## 4. Storage and per-session copies

- **System of record:** PostgreSQL. Each dataset table has `workspace_id` and, for demo sessions, `session_id`.
- **Seed import:** `scripts/import_seeds.py` reads the pinned source files and writes normalised seed files to
  `data/seeds/`. A database seed command then loads them.
- **Per-session copy:** when a demo session starts, the sample workspace's records are copied under a new `session_id`.
  Actions in that session change only that copy.
- **Cleanup:** expired demo sessions are deleted by a scheduled job. Receipts for those sessions remain in the ledger
  with their session id.
- **Every query is scoped** by `workspace_id`, and by `session_id` where present. A test asserts that no query can read
  another session's rows.

## 5. Lookup states: found, empty, error

Every data access used by the review returns exactly one state:

| State | When | Carries | What the review does |
|---|---|---|---|
| `found` | One or more matching records | Table, record ids, values, read time | Evidence for verified or contradicted |
| `empty` | The lookup ran and nothing matches | The query description | Claim labelled **missing data** (or EP-10 if no record is expected) |
| `error` | The lookup could not run: database down, timeout, malformed input, permission | Error type and message | Review marked **incomplete**, reply held, never counted as a bot mistake |

Validation on upload and import rejects, as `error` with reasons:
- missing required columns;
- wrong types (a non-numeric amount, an unparseable date);
- out-of-range values (negative quantities, dates in an impossible future);
- duplicate primary keys.

Rejected data is never quietly scored.

## 6. Benchmark data (cases with known right answers)

Purpose: measure how often EvalProof's findings are right, compared with other approaches on the same cases.

### 6.1 How cases are built

1. Start from a session copy of a sample company.
2. Run a scripted customer request and a bot reply through the action gateway, with a **known injected fault** or none.
   - Fault families map to EP codes: an invented action, a wrong fact, wrong maths, wrong policy, no consent, a hidden
     failure, a privacy leak, an unbacked promise, a skipped identity check.
   - A share of cases has **no fault**, to measure false alarms.
3. The **ground truth comes from the database state and the action log**, not from a person's opinion. For example, a
   refund claim is false exactly when no matching executed refund exists.
4. Each case is stored with its inputs, the reply, the expected findings and the fault that was injected.

### 6.2 Natural cases

Natural mistakes come from two places:
- **Recorded real-model conversations** (section 2.4), with ground truth from replaying their tool calls against the
  pinned database.
- **Our demo bot variants** (Claude Haiku through `claude -p`), answering generated scenario questions.

Where the database cannot decide a label, the author labels by hand (section 2.7, recorded as `your-input`), and a
sample is double-checked (section 15).

### 6.3 Outside sets

The outside datasets (section 2.5) are scored with their own labels mapped to ours, and reported separately.

### 6.4 Split and freeze

- Cases are split into **development** and **held-out** sets with a fixed seed, **by task**, so no task appears in
  both. Splitting by conversation is not enough: the published results run each task 4 times per model, and those runs
  are near-copies, so a conversation-level split would leak a task's answer into the held-out set. Generated cases
  are grouped by the template and seed record they were made from, for the same reason.
- The split, and the predictions for the held-out results, are committed **before** any tuning of the engine on
  development cases.
- The held-out set is scored only when a version is finished. Every re-score is logged with its reason.

### 6.5 What is measured

The measurement plan is in the product requirements, section 7:
- per EP code: caught, missed, and wrong flags, with counts and intervals;
- false alarms on clean replies;
- the same cases run through the model-as-judge and keyword baselines.

### 6.6 Preparing and exploring recorded conversations

Before recorded conversations become cases, a script prepares them in fixed steps, and each step writes its counts:

1. **Load** only from the pinned clone; the commit is checked first (`scripts/inspect_tau2_results.py` does this).
2. **Clean**: normalise message roles and tool results, mark a tool result as an error when the record says so or
   its text starts with "Error", and drop conversations with no messages. Every dropped conversation is counted with
   its reason.
3. **Explore** before labelling: class balance per EP code, tool-error rates per domain and model, conversation length,
   and runs per task. Anything unexpected is written down before the split is frozen.
4. **Features for the baselines only**: the keyword checker's word lists, and sentence tense and modality used to
   study offers versus completed claims. EvalProof's decision step uses records, not learned features.

### 6.7 Grouping and intervals

- A rate over generated cases uses a Wilson interval, one case per generated case.
- A rate over recorded conversations is decided per conversation, but its interval comes from resampling whole tasks
  (a task-level bootstrap with a fixed seed), and the per-task share is reported beside it.
- Each reported rate states its unit (case, conversation or task) and its count.

## 7. Privacy rules

- No real personal data, in the repository or in the live demo.
- `data/private/` is gitignored, for anything that must not be committed.
- The ethics gate scans committed data for patterns that look like real personal data:
  - email domains other than `example.com` and the benchmark's own fictional domains;
  - card numbers that pass the Luhn check and are not masked.

  Anything flagged must be explained or removed before a run.
- Model-assisted steps receive only the records needed for the claim being checked.

## 8. Dataset cards

Every dataset gets a card in `data/cards/<dataset>.md`, following the "datasheets for datasets" practice:

| Section | Answers |
|---|---|
| Motivation | Why the dataset exists, and why EvalProof uses it |
| Composition | What one item is, the fields, and which subset we use (counts generated, not typed) |
| Collection | Who made it, how, and when |
| Processing | Every transformation we apply, with the script that applies it |
| Uses | What it may and may not be used for here |
| Licence | Code licence, data licence, attribution text |
| Known issues | Caveats from the source (for example, task changes in τ²-bench results) and ones we found |
| Maintenance | Pinned version, checksum, and how to update |

## 9. Licence matrix

`data/LICENCES.md` lists, for each source: code licence, data licence, attribution required, redistribution allowed,
and whether we commit the files or fetch them at build time. **Sources whose data licence does not allow
redistribution are fetched by script and never committed.**

## 10. Data dictionary

`docs/DATA_DICTIONARY.md` (written with the database schema) defines every table and field: type, meaning, allowed
values, unit, whether it can be null, and which EP checks read it. Status values, including the spelling difference
noted in 2.1, are listed exactly as they appear in the data.

## 11. Lineage

```mermaid
flowchart LR
    src["Pinned sources<br/>(τ²-bench, outside datasets)"] --> fetch["scripts/import_seeds.py<br/>fetch + checksum"]
    gen["scripts/generate_company.py<br/>(seeded)"] --> seeds
    fetch --> validate["validation + quality checks"]
    validate --> seeds["data/seeds/"]
    validate --> qrep["reports/data/ (counts, rejects)"]
    seeds --> db[("PostgreSQL<br/>workspace / session copies")]
    db --> bench["Benchmark builder<br/>ground truth from DB state"]
    fetch --> ext["Outside sets<br/>(mapped labels)"]
    bench --> split["dev / held-out split (frozen)"]
    ext --> eval["Evaluation"]
    split --> eval
    eval --> reports["reports/eval/"]
```

## 12. Integrity

- Every fetched file is pinned by URL and version, and its SHA-256 checksum is stored in `data/checksums.txt`.
- The import refuses to continue if a checksum differs, and writes an `error` entry to the run log.
- Seeds and benchmark files carry the generator version and seed that produced them.

## 13. Data quality checks

Run on every import and upload. Results are written to `reports/data/quality-<date>.json`:
- required fields present, types correct, no duplicate keys;
- references resolve (every order's customer exists, every payment's order exists);
- values in range (amounts not negative, dates possible, statuses from the allowed list);
- totals consistent (order totals equal the sum of their items, where the source defines one).

A failed check stops the import for that table. It never drops rows silently.

## 14. Contamination risk

Models may have seen public benchmarks, including τ²-bench, during training. A model-as-judge baseline could then
look better than it really is on those cases. Mitigations:
- freshly generated companies and cases;
- results reported separately per source;
- this risk stated in the results, not hidden.

**What has been looked at during building.** While building claim extraction (2026-12-20), the published retail and
airline conversations were used to find phrasings the rules misread. They are now development data for the extractor.
The telecom conversations, the natural set for prediction P8, were not looked at and stay unseen until that run.
Every later look at any held-out or natural set is logged here with its date and reason.

## 15. Label quality

- A written label guide (`docs/LABEL_GUIDE.md`), versioned.
- A second labelling pass on a random sample of hand-labelled cases. Agreement is reported with its count and an
  agreement statistic (Cohen's kappa).
- Disagreements are resolved by a written rule, and both labels are kept.

## 16. Sample size

`scripts/plan_sample_size.py` reads the planned counts in `scripts/config/sample_size.toml` and writes
`reports/sanity/sample_size.json`, which shows whether each count can actually test its prediction. The results and
the backup rules are in `docs/PREDICTION_CHECKS.md`. In short:

| Set | Planned | Backup floor |
|---|---|---|
| Labelled chatbot mistakes in held-out simulated conversations | 150 | 100 |
| Held-out cases per code, EP-1 and EP-6 | 100 | 50 |
| Held-out EP-6 cases for the text-only comparison | 50 | 30 |
| Held-out clean replies | 150 | 127 |
| Cases per outside subset | 400 | 200 |

Between the floor and the plan, results are reported with the smaller count stated. Below the floor, the affected
prediction is recorded as "not tested: too few cases", more cases are generated, and the run is repeated with a note.
A set is never quietly dropped.

## 17. Retention and deletion

- Demo session data is deleted when the session expires. Receipts remain, with no personal data inside them.
- Uploaded workspace data can be deleted by the workspace admin. Deletion removes records and uploads, and writes a
  receipt that the deletion happened.
- Nothing uploaded is used to train or tune anything.

## 18. Files this plan will create

| Path | Created in | Content |
|---|---|---|
| `data/SOURCES.md` | Seed import | Source, version, commit, licence, adaptation mapping |
| `data/seeds/` | Seed import | Normalised seed files for each sample company |
| `data/benchmark/` | Validation phase | Cases, labels, split file |
| `reports/data/` | Seed import | Row counts and validation results, written by scripts |
| `scripts/import_seeds.py` | Seed import | Fetches the pinned files, verifies them, writes seeds |
| `scripts/generate_company.py` | Seed import | Seeded synthetic companies |
| `scripts/enrich_retail.py` | Seed import | Adds dates and the returns and shipping-fee clauses to the retail copy |
| `data/cards/` | Seed import | One dataset card per source |
| `data/LICENCES.md` | Seed import | Licence matrix |
| `data/checksums.txt` | Seed import | SHA-256 of every fetched file |
| `data/redteam/attacks.yaml` | Red-team work | Our own attack list |
| `docs/DATA_DICTIONARY.md` | Database schema | Every table and field |
| `docs/LABEL_GUIDE.md` | Validation phase | How hand labels are assigned |
| `scripts/plan_sample_size.py` | Prediction checks (done) | Whether each planned case count can test its prediction |
| `scripts/inspect_tau2_results.py` | Prediction checks (done) | Counts from the pinned τ²-bench release and its published results |
| `reports/sanity/` | Prediction checks (done) | The two scripts' JSON output |

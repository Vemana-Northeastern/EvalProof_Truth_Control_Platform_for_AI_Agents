# Data plan

| | |
|---|---|
| **Version** | 0.1 |
| **Date** | 2026-12-20 |
| **Status** | Plan. No data has been imported yet. |

This document says where every piece of data in EvalProof comes from, how it is stored, how lookups report their
state, how benchmark data with known answers is built, and what privacy rules apply.

## 1. Principles

1. **Only public or synthetic data.** No real customer, no real person, no scraped personal data.
2. **Every dataset has a recorded source:** URL, version, commit and licence, written in `data/SOURCES.md` when imported.
3. **Imported data is never edited by hand.** Changes are made by scripts, so they can be reproduced.
4. **Counts are never typed into documents.** Row counts and statistics are written by the import scripts into
   `reports/data/`, and documents quote them from there.

## 2. Sources

### 2.1 τ²-bench (public benchmark)

| Field | Value |
|---|---|
| Repository | `github.com/sierra-research/tau2-bench` |
| Licence | MIT (checked 2026-12-20 via the GitHub API) |
| Version to use | Release `v2.0.0` (published 2026-10-20), tag commit `989d3285ae669e49503324bdb9981bf14fccedeb` |
| Domains used | `retail` and `airline` |
| Files per domain | `db.json` (records), `policy.md` (policy text), `tasks.json` (benchmark tasks) |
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

## 3. The sample companies

| Workspace | Built from | What it shows |
|---|---|---|
| **Northwind Outfitters** (retail) | τ²-bench retail records and policy, renamed and lightly adapted | Orders, returns, exchanges, refunds, address and payment changes |
| **Skyline Air** (airline) | τ²-bench airline records and policy | Bookings, cancellations, changes, baggage, compensation rules |
| Generated companies | Synthetic generator | That the engine works on any data with the same shape |

The adaptation (company names, the policy title) is done by a script, and the mapping is kept in `data/SOURCES.md`.
Record values used for checking (statuses, amounts, dates) are not changed.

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

Separately from injected faults, the demo bot variants (Ollama locally) generate replies to scenario questions. These
are labelled by checking against the database where possible, and by the author by hand where not. Hand labels are
recorded as `your-input`, and a sample is double-checked.

### 6.3 Split and freeze

- Cases are split into **development** and **held-out** sets with a fixed seed, by conversation, so no conversation
  appears in both.
- The split, and the predictions for the held-out results, are committed **before** any tuning of the engine on
  development cases.
- The held-out set is scored only when a version is finished. Every re-score is logged with its reason.

### 6.4 What is measured

The measurement plan is in the product requirements, section 7:
- per EP code: caught, missed, and wrong flags, with counts and intervals;
- false alarms on clean replies;
- the same cases run through the model-as-judge and keyword baselines.

## 7. Privacy rules

- No real personal data, in the repository or in the live demo.
- `data/private/` is gitignored, for anything that must not be committed.
- The ethics gate scans committed data for patterns that look like real personal data:
  - email domains other than `example.com` and the benchmark's own fictional domains;
  - card numbers that pass the Luhn check and are not masked.

  Anything flagged must be explained or removed before a run.
- Model-assisted steps receive only the records needed for the claim being checked.

## 8. Files this plan will create

| Path | Created in | Content |
|---|---|---|
| `data/SOURCES.md` | Seed import | Source, version, commit, licence, adaptation mapping |
| `data/seeds/` | Seed import | Normalised seed files for each sample company |
| `data/benchmark/` | Validation phase | Cases, labels, split file |
| `reports/data/` | Seed import | Row counts and validation results, written by scripts |
| `scripts/import_seeds.py` | Seed import | Fetches the pinned files, verifies them, writes seeds |
| `scripts/generate_company.py` | Seed import | Seeded synthetic companies |

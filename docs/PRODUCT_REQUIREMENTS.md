# EvalProof: product requirements

| | |
|---|---|
| **Document** | Product requirements (what the product must do and how we will know it does) |
| **Version** | 0.3 |
| **Date** | 2026-12-20 |
| **Status of the product** | Not implemented yet. Every requirement below is `planned` until its acceptance test passes. |

## 1. Problem

AI agents now answer customers and take actions for businesses: refunds, cancellations, address changes. They
sometimes state things that are not true. They say a refund was made when it failed, quote the wrong policy, get the
arithmetic wrong, or reveal another person's details. The customer acts on the false statement, and the business carries
the cost.

A business today usually finds out after the fact, from a complaint. It needs every statement and every action checked
against its own records and policy **before** the customer sees or receives it, with evidence for each decision.

## 2. Product summary

EvalProof is a truth-control platform for AI agents. A company connects:
- its data (orders, payments, accounts);
- its policy document;
- its chatbot, which stays a separate system.

Every reply and every action the chatbot attempts is reviewed by EvalProof's multi-agent system first:
- each claim is checked against the records;
- a finding with a named mistake type is produced;
- the reply is sent, corrected or held for a person.

The company's staff work the held cases in a review workspace. Every decision leaves a tamper-evident receipt.

## 3. Users

| User | Goal | Uses |
|---|---|---|
| **Customer** | Get correct answers and only the actions they agreed to | The company's chat; confirmation cards |
| **Support staff** | Resolve held replies quickly, with the evidence in front of them | Tickets, live conversations, incidents, dashboards, Case Builder |
| **Developer / admin** | Connect the bot, data and policy; prevent a worse bot version from shipping | Integrations, policy rules, test suites, release gate, SDK, CLI |

## 4. Principles (apply to every requirement)

1. **The checked system never checks itself.** The chatbot is a separate service; EvalProof reviews it from outside.
2. **Records decide, not models.** Models may help read language. The verdict on a claim comes from code comparing it
   with the records and approved rules.
3. **Every number has a source.** Any count, rate or score shown anywhere is computed from stored records. Otherwise it
   is labelled as a judgment.
4. **No data is not an error.** "Nothing found" and "the lookup failed" are different states everywhere: data, API, UI
   and reports.
5. **"Not implemented yet" beats pretending.** A feature that does not exist says so.
6. **No API keys and no private data in the repository.** The live deployed app alone uses a disclosed, author-paid key held
   outside the repository (ADR 0006, amendment 2).

## 5. Functional requirements

IDs are stable. Each requirement lists its acceptance check, the test or observation that proves it is met.

### 5.1 Workspaces, accounts and roles

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-WS-1 | "Try now" asks only for a display name (with a note not to use personal information); a session key in a secure cookie identifies the session. No email or other personal data is requested anywhere | End-to-end test; email-like and phone-like names are rejected |
| FR-WS-1a | Optional "Save my workspace" with username and password (no email); the password is stored only as an Argon2id hash; the form states that a forgotten password cannot be recovered | API and end-to-end tests |
| FR-WS-1b | Sessions are managed as defined in `architecture/SESSIONS_AND_STATE.md`: multi-tab sync, catch-up after a hidden tab or a lost connection, URL-restored views, and exactly-once actions | Tests listed in that document, section 8 |
| FR-WS-2 | A user creates or joins a company workspace before choosing a role | Role selection is unreachable without a workspace |
| FR-WS-3 | Within a workspace the user chooses Customer or Staff, and can switch at any time | Switching keeps the same workspace and session |
| FR-WS-4 | A ready-made sample company is available with no setup | From "Try now", a visitor reaches the sample company's chat without any other form |
| FR-WS-5 | Admins can invite members and assign roles (admin, developer, reviewer) | Role permissions enforced by API tests |

### 5.2 Company data

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-DATA-1 | Upload a spreadsheet (CSV) or use a sample dataset | Uploaded rows are queryable; schema shown |
| FR-DATA-2 | Every lookup returns one of three states: found (with record id), empty, or error (with reason) | Tests for each state; the UI shows them differently |
| FR-DATA-3 | EvalProof's access to company data is read-only, except through the action gateway | A write attempt outside the gateway is rejected and logged |
| FR-DATA-4 | Each demo session works on its own copy of the sample data | Actions in one session do not appear in another |
| FR-DATA-5 | Malformed or out-of-range data is rejected as an error, never quietly scored | Validation tests with bad rows |

### 5.3 Policy Studio

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-POL-1 | Upload a policy document (text or Markdown) | Stored with a version number |
| FR-POL-2 | The Policy Interpreter proposes structured rules, each linked to the clause it came from | Each proposed rule shows its source clause |
| FR-POL-3 | No rule is used until a person approves it | Unapproved rules are ignored by the engine (test) |
| FR-POL-4 | Rules are versioned; a finding cites the rule version in force at the time | Changing a rule does not alter past findings |

### 5.4 Bot connection (the chatbot stays separate)

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-BOT-1 | The built-in demo bot runs as a separate service on its own model (Claude Haiku: `claude -p` locally, the API in the live app only) | The bot runs and is reviewed with no API key |
| FR-BOT-2 | Demo bot variants: careful, sloppy, and one with a known bug | Each variant produces its expected kind of mistake in tests |
| FR-BOT-3 | Fault switches turn specific bot faults on and off (hide errors, misquote policy, skip identity check) | Turning a fault on produces matching findings |
| FR-BOT-4 | An external bot can connect through an HTTP endpoint or the SDK | Contract tests with a stub external bot |
| FR-BOT-5 | Connection health is checked and shown | Disconnected bot shows an error state, not silence |

### 5.5 Live review (the core)

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-REV-1 | Every bot reply is reviewed before the customer sees it | No reply reaches the customer chat without a review record |
| FR-REV-2 | A reply is split into single claims | Extraction tests on fixed examples |
| FR-REV-3 | Each claim is checked against records and approved rules and labelled verified, contradicted, can't verify, or missing data | Labelled examples pass |
| FR-REV-4 | The review outcome is PASS (send), FIX (correct and retry), or HOLD (send to staff) | Outcome rules tested, including that any critical finding forces HOLD |
| FR-REV-5 | On FIX, a correction note goes back to the bot; the bot's retry is reviewed again | Retry loop tested; retry count limited, then HOLD |
| FR-REV-6 | On HOLD, the customer sees that a person is checking, and a ticket is created | End-to-end test |
| FR-REV-7 | A verified reply shows a "checked" badge that opens its evidence | UI test |

### 5.6 Findings and mistake types

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-EP-1 | Every problem is reported as a finding with a mistake type EP-1 to EP-10 | Schema test |
| FR-EP-2 | A finding contains the sentence, the claim, what the records show, related types, evidence kind (verified record vs judgment), policy reference, suggested fix, customer impact and receipt id | Schema test; missing fields fail |
| FR-EP-3 | Mistake types: EP-1 invented action · EP-2 wrong fact · EP-3 wrong maths · EP-4 wrong policy · EP-5 no permission · EP-6 hidden failure · EP-7 privacy leak · EP-8 unbacked promise · EP-9 skipped identity check · EP-10 can't verify | One or more tests per type that fail on the fault and pass on the correct reply |
| FR-EP-4 | EP-3 shows the step-by-step recalculation and where it diverged | Test on a wrong refund amount |
| FR-EP-5 | EP-10 content is never shown as verified | Test |
| FR-EP-6 | Each conversation gets a report: claims verified out of claims checked, findings by severity, timeline, actions | Report numbers match stored findings (test) |

### 5.7 Actions and consent

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-ACT-1 | The bot cannot perform actions directly; it requests them from EvalProof's action gateway | Direct calls rejected |
| FR-ACT-2 | Policy rules are checked before any action is offered | Rule-violating action blocked with its finding |
| FR-ACT-3 | The customer sees a confirmation card with the exact action details | UI test |
| FR-ACT-4 | Consent is bound to the exact details and expires | A changed amount, order or method, or an expired consent, is blocked as EP-5 |
| FR-ACT-5 | Actions above a set value also need staff approval | Test |
| FR-ACT-6 | The action's real result (success or error) is recorded and compared with what the bot then says | A hidden error produces EP-6 |

### 5.8 Staff workspace

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-TKT-1 | Held replies become tickets with findings, evidence, policy clause and suggested fix | Ticket contents test |
| FR-TKT-2 | Staff can approve, edit and send, reject, or take over the conversation | Each action updates the customer chat (end-to-end test) |
| FR-TKT-3 | Tickets have priority, owner, status and a time limit | API tests |
| FR-LIVE-1 | Customer chat, review steps and staff screens update live for the same session | Live-update test across two browsers |
| FR-LIVE-2 | A second device can join a session as the customer (link or QR code) | End-to-end test |
| FR-LIVE-3 | Any session can be replayed step by step | Replay matches the stored events |

### 5.9 Scenarios and test cases

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-SIM-1 | The Scenario Generator builds customer questions from any workspace's tables and rules (lookups, maths, policy edge cases, actions, privacy probes, tricks) | Works on the sample company and on an uploaded dataset |
| FR-SIM-2 | Staff can start simulated customers; every simulated conversation is labelled simulated | Label present in UI, data and reports |
| FR-SIM-3 | A guided demo story shows every mistake type at least once | Story run produces all ten types |
| FR-CASE-1 | Staff can add a case: starting data, customer message, prediction, and the falsifier (what result would prove the bot wrong) | Case form validation |
| FR-CASE-2 | The prediction is stored before the case runs, and the result is compared with it | Stored order checked |
| FR-CASE-3 | Saved cases join the regression suite and run on every bot version | Regression run includes new cases |

### 5.10 Evidence, history and monitoring

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-LED-1 | Every review decision writes a receipt into a hash-chained ledger | Ledger tests |
| FR-LED-2 | Anyone can verify the ledger in the browser; any edit to a past receipt breaks verification | Tamper test |
| FR-TRC-1 | Every bot message and every agent step is traced (OpenTelemetry format) and stored by EvalProof | Trace present for each step |
| FR-TRC-2 | For model-assisted steps the trace shows exactly what the model was given and what it returned | Trace viewer test |
| FR-ANA-1 | Dashboard: claims checked, outcomes, findings by type over time, per bot version, all computed from stored records | Dashboard values equal database queries (test) |
| FR-INC-1 | Repeated findings are grouped into incidents, with the likely cause stated as a judgment | Incident created when a fault is switched on |
| FR-INC-2 | Alerts can be sent to a webhook | Webhook test |

### 5.11 Adversarial testing and release

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-RT-1 | An attacker agent sends tricky messages to the bot automatically | Attack run produces stored attempts |
| FR-RT-2 | A public "try to make it lie" page records attempts; successful ones become test cases | End-to-end test |
| FR-REL-1 | A release check runs all cases against a new bot version and fails if it is worse than the current one | Gate fails on a deliberately worse version |
| FR-REL-2 | The release check runs as a GitHub Action | Workflow run |

### 5.12 For developers

| ID | Requirement | Acceptance check |
|---|---|---|
| FR-DEV-1 | SDK: a company's bot sends replies and action requests to EvalProof in a few lines | Example app test |
| FR-DEV-2 | CLI: `evalproof audit`, `evalproof verify`, `evalproof test`, `evalproof gate` | CLI tests |
| FR-DEV-3 | MCP add-on so AI tools can route actions through the gateway | Contract test |
| FR-DEV-4 | Self-hosting with one `docker compose up` | Clean-machine run |
| FR-DEV-5 | Conversation Auditor: upload a past conversation with its data and receive a full findings report | Works on a sample transcript |
| FR-DOC-1 | Website: home, guided tour, documentation, changelog, evidence results page, case study | Pages exist and pass accessibility checks |
| FR-DOC-2 | Docs assistant that answers only from EvalProof's documentation and cites the page | Answers without a source are refused |

## 6. Non-functional requirements

| ID | Requirement | Acceptance check |
|---|---|---|
| NFR-1 | No API key is needed for the local run or stored in the repository; only the two documented live-app files read one | Secret scan and key-read check pass |
| NFR-2 | No personal or private data in the product's repository or history | Privacy check passes |
| NFR-3 | Every number shown in the product, docs or reports comes from a stored record or is labelled a judgment | Number-provenance check passes |
| NFR-4 | All tests run with no model available (recorded model replies) | Test suite passes offline |
| NFR-5 | Reproducible installs: lockfiles for every package manager | Clean-machine install and tests pass |
| NFR-6 | Accessibility: keyboard use, labelled controls, sufficient contrast | Automated accessibility checks pass |
| NFR-7 | Works on phone and desktop widths | Browser tests at phone and desktop sizes |
| NFR-8 | Every run of the review pipeline, evaluation and checks is logged | Run log entry per run |
| NFR-9 | Errors are never swallowed: failures surface as error states with a reason | Error-path tests |

## 7. How the product's accuracy will be measured

EvalProof is only useful if its findings are right. The measurement plan:
- A benchmark of conversations where the true answer comes from the database state (for example, whether a refund row
  exists), split into development and held-out sets before any tuning.
- For each mistake type: how many real mistakes were caught, and how many flags were wrong. Each is reported with its
  count and an interval.
- False alarms on correct replies.
- Comparison on the same cases with three other approaches, from weakest to strongest: the chatbot alone (no check, so
  every mistake reaches the customer), a keyword checker, and an AI judge given the same records. Beating the chatbot
  alone is the core goal; beating the AI judge on accuracy is a reach goal (`PREDICTIONS.md`).
- Whether each approach gives the same verdict when a case is reviewed again, and how many model calls it needs.
- Human labels on a sample, to check the benchmark's own labels.
- Zero observed failures reported as an upper bound, never as a guarantee.

Results will be published with the commands that reproduce them. No results exist yet.

## 8. Out of scope for version 0.1

- Live connections to commercial helpdesk or e-commerce systems; data arrives by upload or sample datasets.
- Voice channels.
- Billing and paid plans.

## 9. Version history

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-20 | First requirements, from the product design decisions |
| 0.3 | 2026-12-20 | Measurement plan: chatbot-alone baseline added, AI judge comparison marked as a reach goal, consistency and model-call measures added |
| 0.2 | 2026-12-20 | Sign-in replaced: display name and session key, optional username and password, no personal information; session-state requirement added |

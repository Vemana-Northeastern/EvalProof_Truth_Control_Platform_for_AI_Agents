# Decision records

Each record states one significant decision: its context, the decision, the alternatives that were rejected and why, and the consequences. Records are never rewritten; a changed decision gets a new record that supersedes the old one.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-separate-chatbot-service.md) | The chatbot is a separate service, never part of EvalProof | Accepted |
| [0002](0002-records-decide-not-models.md) | Records and approved rules decide verdicts; models only assist with language | Accepted |
| [0003](0003-consent-bound-to-exact-action.md) | Consent is bound to the exact action details and expires | Accepted |
| [0004](0004-typescript-platform-python-evaluation.md) | TypeScript platform (Next.js; NestJS replaced, amendment 1); Python only for evaluation | Accepted |
| [0005](0005-langgraph-review-graph.md) | The review is orchestrated as a LangGraph.js graph | Accepted |
| [0006](0006-no-api-keys-model-access.md) | Model access: `claude -p` locally; a disclosed API key for the live app only | Accepted, amended |
| [0007](0007-postgres-per-session-data.md) | PostgreSQL with Prisma; each demo session gets its own data copy; Neon and Upstash for hosting | Accepted |
| [0008](0008-repository-layout.md) | Repository layout | Accepted |
| [0009](0009-built-in-tracing.md) | Built-in OpenTelemetry tracing instead of LangSmith | Accepted |
| [0010](0010-hash-chained-receipts.md) | Hash-chained receipt ledger with an independent verifier | Accepted |
| [0011](0011-no-personal-information-identity.md) | No personal information: display name with a session key, optional username and password | Accepted |

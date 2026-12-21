# ADR 0007: PostgreSQL with Prisma; each demo session gets its own data copy; Neon and Upstash for hosting

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

Actions in the demo (refunds, cancellations) must really change data, and one visitor's actions must not affect another's. The public seed data is a fixed snapshot.

## Decision

- PostgreSQL is the system of record, accessed through Prisma with versioned migrations.
- Each demo session works on its own copy of the sample company's records, scoped by a session id.
- Hosted: Neon (PostgreSQL) and Upstash (Redis for the live channel). Local: both in Docker Compose.
- Connection strings for hosted services live only in the hosting provider's settings, never in the repository.

## Alternatives considered

- **Shared demo database.** Rejected: visitors would see each other's changes.
- **In-memory data only.** Rejected: it gives no realistic persistence, tickets or ledger.
- **Database branch per session.** Considered. Per-session scoping is simpler and enough for the demo's scale.

## Consequences

- Session data needs a cleanup job.
- The design must keep every query scoped by session and workspace. This is tested.

## Amendment 1 (2026-12-20): the website keeps sessions in memory

**Change.** The website keeps each visitor's session in server memory (`src/web/lib/store.ts`). Each session still
gets its own copy of the sample company's records, its own receipt chain and its own traces, so the isolation this
decision asked for holds. The PostgreSQL package (`src/db`: schema, migrations and session-scoped queries, with its
own tests) is built, but the website does not use it yet. Redis and Upstash are not used.

**Why.** It was the fastest way to a working site with real per-session isolation before the deadline. The
"in-memory only" alternative was rejected above for lacking persistence; that cost is now accepted for the demo.

**What it costs.**
- A session is lost when the server restarts, and sessions are not shared between server instances. The live site
  needs a single long-running instance, or sessions can disappear between requests; this is checked at deployment.
- No cleanup job is needed: sessions end with the process or when the visitor resets.

**Next.** Wire `src/db` into `src/web/lib/store.ts` behind the same functions.

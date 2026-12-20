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

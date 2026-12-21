# ADR 0009: Built-in OpenTelemetry tracing instead of LangSmith

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

Every bot message and every agent step needs a full history: what each step received, what it returned, and how long it took. For model-assisted steps, the exact model input and output must be visible. LangSmith offers this, but needs its own API key and sends conversation content to an external service.

## Decision

- Spans are recorded in the OpenTelemetry format and stored in EvalProof's own database (`src/tracing`).
- A built-in trace viewer shows each session's timeline and links each span to its receipt.
- An optional exporter to external tools (such as LangSmith) may be added later, off by default.

## Alternatives considered

- **LangSmith as the primary store.** Rejected: it needs an API key, and conversation data would leave the system.
- **Self-hosted third-party tracing server.** Rejected for version 0.1: an extra service to run, and it still needs keys
  between components.

## Consequences

- The trace viewer must be built.
- The standard format keeps export possible later.

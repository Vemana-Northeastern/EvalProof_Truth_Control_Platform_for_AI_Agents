# ADR 0005: The review is orchestrated as a LangGraph.js graph

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

A review has several specialised steps (extraction, evidence lookup, calculation, policy, consent, privacy, judgement, correction, receipt), some conditional and some looping (the FIX retry). Each step must be traceable.

## Decision

- The review is a LangGraph.js state graph in `src/agents`. Each agent is a node with typed input and output.
- Conditional edges route claims to specialists. The Judge node calls the deterministic engine.
- Every node emits a trace span.

## Alternatives considered

- **A single prompt doing everything.** Rejected: not traceable per step, and the verdict would come from a model.
- **Hand-written orchestration.** Rejected: it would rebuild branching, state and retries that the graph library already
  provides.

## Consequences

- Each node is testable in isolation with recorded inputs.
- The library becomes a dependency to pin and track in the lockfile.

# ADR 0001: The chatbot is a separate service, never part of EvalProof

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

EvalProof checks what a chatbot says and does. An early design placed the chatbot inside the same multi-agent graph as the reviewers. That makes the system under review part of the reviewer: a shared prompt, shared state or shared failure could make the bot's errors invisible to the check.

## Decision

- The chatbot runs as its own service (`src/demo_bot`), with its own model and tools.
- It reaches customers only through EvalProof: drafts go to the review API, and actions go to the action gateway.
- External company bots connect the same way, through an HTTP endpoint or the SDK.
- The built-in demo bot is its own package on its own model (Claude Haiku: `claude -p` locally, the API in the live app
  only; ADR 0006, amendment 2). Originally it used open models through Ollama and WebLLM.

## Alternatives considered

- **Chatbot as one node in the review graph.** Rejected: the checked system would share state with its checker.
- **Review after delivery (offline audit only).** Rejected as the main mode, because the customer would already have
  read the false statement. It is kept as a separate feature, the Conversation Auditor.

## Consequences

- There is a clear contract between bot and platform, testable with a stub bot.
- There is some extra latency per reply, because every draft makes a review round trip.
- The demo needs bot variants (careful, sloppy, buggy) and fault switches, built as part of the demo bot service.

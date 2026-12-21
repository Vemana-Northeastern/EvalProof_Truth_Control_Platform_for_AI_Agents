# ADR 0003: Consent is bound to the exact action details and expires

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

A customer saying "yes" earlier in a chat does not mean they agreed to whatever the bot does next. Bots can change an amount, an order or a payment method between asking and acting.

## Decision

- The bot cannot act directly; it calls the action gateway.
- The gateway checks approved rules, then shows the customer a confirmation card with the exact details.
- On confirmation, consent is stored as a hash of those details with an expiry.
- An action executes only if its details hash matches an unexpired consent. Otherwise it is blocked and recorded as EP-5.
- Actions above a workspace-defined value also need staff approval.

## Alternatives considered

- **Detect "yes" in the customer's text.** Rejected: it is ambiguous, and it is not bound to specific details.
- **Trust the bot's own tool calls.** Rejected: the bot is the system under review.

## Consequences

- Consent violations become exactly testable, including property tests over changed details.
- Companies using EvalProof must route actions through the gateway (the SDK or the MCP add-on).

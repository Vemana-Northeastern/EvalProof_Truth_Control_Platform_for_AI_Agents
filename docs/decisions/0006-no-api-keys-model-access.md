# ADR 0006: No API keys anywhere; models via Ollama, WebLLM and `claude -p`

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

The project must run for anyone without an API key, and no key may appear in the code, configuration or repository. Tests must pass on a clean machine with no model available.

## Decision

- **Demo bot and model-assisted agents:** Ollama with an open model locally, and WebLLM in the visitor's browser on the
  live site.
- **Claude:** used only through `claude -p` with the author's Northeastern login, for local baseline and labelling runs.
  It is never called from the deployed product.
- **Tests:** use recorded model replies (fixtures). The decision engine needs no model.
- **Enforcement:** the code never reads any `*_API_KEY` variable, and a check fails the build if it does.
- **When no model is available on the live site:** the page shows a labelled recorded conversation, never a silent
  fallback.

## Alternatives considered

- **A hosted model API with a key.** Rejected: it is not permitted, and would make the project unrunnable for others.

## Consequences

- Open-model quality is lower than frontier models. That is acceptable for the bot under review, and is itself useful,
  because it produces realistic mistakes.
- Model-dependent features need a recorded path on the live site.

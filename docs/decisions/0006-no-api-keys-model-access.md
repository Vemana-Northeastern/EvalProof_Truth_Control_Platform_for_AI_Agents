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

## Amendment (2026-12-20): Claude runs the agents; a hosted Ollama server runs the demo chatbot

Decided with the user while building the review graph (Step 17b):
- **Agents:** each agent's language work runs on Claude through `claude -p` with the user's Northeastern login, with
  the model matched to the job: Haiku for frequent simple tasks, Sonnet for core reasoning, Opus for the rarest and
  hardest (policy documents to rules). No key is read: the child process never receives a variable ending in
  `API_KEY`. If Claude is not signed in, Ollama is the backup, then each agent's deterministic path. The Judge's
  verdict never comes from a model.
- **Chatbot:** a small open model through Ollama, on the laptop for the instructor's run. For the public demo, the same
  Ollama runs on a small self-hosted server for about 10 days. Its endpoint has no token: a proxy allows only the chat
  call for one model, with size and rate limits. WebLLM and recorded chats are the fallbacks.
- **Live site:** Vercel cannot run `claude -p`, so the agents' model work on the live site replays recorded real runs.
  The verdicts are computed live by the engine.
- **Rejected:** a paid API key in `.env` or in Vercel settings. The course brief forbids keys in `.env` and code that
  reads one, and the instructor runs the project with no key.

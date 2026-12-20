# ADR 0006: Model access: `claude -p` locally; a disclosed API key for the live app only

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

## Amendment 1 (2026-12-20, superseded in part by amendment 2): Claude runs the agents; a hosted Ollama server runs the demo chatbot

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

## Amendment 2 (2026-12-20): Claude for the chatbot too; a disclosed API key for the live app only; Ollama removed

Decided by the author after weighing the hosted-Ollama plan. It replaces the first amendment's chatbot and live-site
arrangements:
- **Everywhere in the submitted code:** the agents keep their per-agent models (Haiku, Sonnet, Opus), and the chatbot
  is Claude Haiku. Both use `claude -p` with the signed-in account; no key is read, and tests use recorded replies.
- **The live deployed app only:** the same models are reached through the Anthropic API, with a key the author pays
  for, held only in Vercel's settings. Exactly two files read it (`src/agents/src/models/anthropic-api.ts` and
  `src/demo_bot/src/anthropic-chat.ts`), and only when `EVALPROOF_MODEL_ACCESS=api` is set. The ethics gate lists both
  as documented exceptions and still fails on any other key read.
- **Disclosed, not hidden.** The README and the working log state this plainly. The code that reads the key stays in
  the repository, rather than being removed after deployment, so the submitted code matches the live app.
- **Ollama and WebLLM are removed.** They existed only to run an open-model chatbot without a key.
- **Known costs:** the course brief asks that code never read `ANTHROPIC_API_KEY`, so this departs from its wording
  for the live app, by the author's choice and in the open. The chatbot and the reviewer are now the same model
  family and may share blind spots; fault switches still create mistakes to catch. Local runs spend the author's
  `claude -p` usage limit, which bounds the size of the validation runs.

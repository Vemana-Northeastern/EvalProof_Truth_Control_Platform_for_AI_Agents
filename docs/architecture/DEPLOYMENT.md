# Deployment

**Status:** design, version 0.1 (2026-12-20). Not deployed yet. The open questions at the end are checked during the
foundations phase, and the outcome is recorded in the working log and the decision records.

## 1. Two ways the same system runs

| | Local (laptop or clean machine) | Live site |
|---|---|---|
| Web app and API | `docker compose up` or `pnpm dev` | Vercel |
| Database | PostgreSQL in Docker | Neon (managed PostgreSQL, free tier) |
| Live channel | Redis in Docker | Upstash Redis (free tier) |
| Demo bot model | Claude Haiku through `claude -p` | Claude Haiku through the Anthropic API (disclosed, author-paid key in Vercel) |
| Agents' model work | Claude through `claude -p` (Northeastern login, no key) | The same per-agent models through the Anthropic API |
| Claude | `claude -p` with the Northeastern login: agents, chatbot, baseline and labelling runs | The Anthropic API (disclosed key), for the agents and the chatbot |
| Tests | Run with recorded model replies; no model needed | Not applicable |
| Secrets | None needed | The Anthropic API key, database and Redis connection strings, stored only in Vercel project settings (`EVALPROOF_MODEL_ACCESS=api`) |

## 2. Live site

```mermaid
flowchart LR
    visitor(["Visitor's browser"]) --> vercel["Vercel<br/>Next.js web app + NestJS API"]
    vercel -- "Anthropic API (disclosed key)" --> anthropic["Claude: agents and demo bot"]
    vercel --> neon[("Neon PostgreSQL")]
    vercel --> upstash[("Upstash Redis")]
    vercel -- "server-sent events" --> visitor
```

## 3. Local and clean-machine run

```mermaid
flowchart LR
    dev(["Developer / auditor"]) --> compose["docker compose up"]
    compose --> app["web + api containers"]
    compose --> pg[("postgres")]
    compose --> redis[("redis")]
    app -. "claude -p (signed in)" .-> claude["Claude"]
```

The clean-machine audit installs dependencies from lockfiles and runs the test suite with no model and no network
access to model providers.

## 4. What is never deployed or committed

- API keys of any kind in the repository or its history. The live app's key lives only in Vercel's settings.
- `.env` files: only `.env.example` with variable names and no values.
- Private data (`data/private/`) and generated output (`output/`).

## 5. Open questions (to verify, not assumed)

1. Whether the NestJS API runs well as Vercel functions, including long-lived server-sent event connections within
   function time limits. If not, the fallback is short polling for the live view, recorded as a decision.
2. Whether Upstash can carry the live channel from serverless functions in the way the design needs.
3. Whether a full review fits within Vercel's function time limit with the API's response times.

# Deployment

**Status:** design, version 0.1 (2026-12-20). Not deployed yet. The open questions at the end are checked during the
foundations phase, and the outcome is recorded in the working log and the decision records.

## 1. Two ways the same system runs

| | Local (laptop or clean machine) | Live site |
|---|---|---|
| Web app and API | `docker compose up` or `pnpm dev` | Vercel |
| Database | PostgreSQL in Docker | Neon (managed PostgreSQL, free tier) |
| Live channel | Redis in Docker | Upstash Redis (free tier) |
| Demo bot model | Ollama with an open model | The same Ollama on a small self-hosted server (about 10 days), behind a proxy with no token; WebLLM and recorded chats as fallbacks |
| Agents' model work | Claude through `claude -p` (Northeastern login, no key); Ollama as backup | Recorded real runs, labelled; verdicts computed live by the engine |
| Claude | `claude -p` with the Northeastern login: the agents, plus baseline and labelling runs | Not used (recorded runs only) |
| Tests | Run with recorded model replies; no model needed | Not applicable |
| Secrets | None needed | Database and Redis connection strings stored only in Vercel project settings |

## 2. Live site

```mermaid
flowchart LR
    visitor(["Visitor's browser"]) --> vercel["Vercel<br/>Next.js web app + NestJS API"]
    visitor -- "WebLLM runs the demo bot locally in the browser" --> visitor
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
    app -. "optional, if installed" .-> ollama["Ollama"]
```

The clean-machine audit installs dependencies from lockfiles and runs the test suite with no model and no network
access to model providers.

## 4. What is never deployed or committed

- API keys of any kind (none are used).
- `.env` files: only `.env.example` with variable names and no values.
- Private data (`data/private/`) and generated output (`output/`).

## 5. Open questions (to verify, not assumed)

1. Whether the NestJS API runs well as Vercel functions, including long-lived server-sent event connections within
   function time limits. If not, the fallback is short polling for the live view, recorded as a decision.
2. Whether Upstash can carry the live channel from serverless functions in the way the design needs.
3. Whether WebLLM loads and responds acceptably on an ordinary laptop browser, and what the page shows when WebGPU is
   unavailable (a labelled recorded conversation, never a silent failure).

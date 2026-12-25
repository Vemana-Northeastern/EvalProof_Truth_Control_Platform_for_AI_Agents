# Deployment

**Status:** design, version 0.2 (2026-12-20). Not deployed yet. Updated for the built website: one Next.js app,
sessions in memory, no database or Redis on the live site yet. The open questions at the end are checked during the
foundations phase, and the outcome is recorded in the working log and the decision records.

## 1. Two ways the same system runs

| | Local (laptop or clean machine) | Live site |
|---|---|---|
| Web app (its route handlers are the API) | `pnpm --filter @evalproof/web dev` | Vercel |
| Sessions and data | In server memory, one copy of the sample company per session (`src/db` with PostgreSQL in Docker is built and tested separately) | In server memory (see open question 4) |
| Live updates | The page polls | The page polls |
| Demo bot model | Claude Haiku through `claude -p` | Claude Haiku through the Anthropic API (disclosed, author-paid key in Vercel) |
| Agents' model work | Claude through `claude -p` (Northeastern login, no key) | The same per-agent models through the Anthropic API |
| Claude | `claude -p` with the Northeastern login: agents, chatbot, baseline and labelling runs | The Anthropic API (disclosed key), for the agents and the chatbot |
| Tests | Run with recorded model replies; no model needed | Not applicable |
| Secrets | None needed | The Anthropic API key, stored only in Vercel project settings (`EVALPROOF_MODEL_ACCESS=api`) |

## 2. Live site

```mermaid
flowchart LR
    visitor(["Visitor's browser"]) -- "HTTPS, polling" --> vercel["Vercel<br/>Next.js web app and route handlers<br/>(sessions in memory)"]
    vercel -- "Anthropic API (disclosed key)" --> anthropic["Claude: agents and demo bot"]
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

1. ~~Whether the NestJS API runs well as Vercel functions.~~ Settled differently: there is no NestJS API; the web
   app's route handlers are the back end, and the live view polls ([ADR 0004, amendment 1](../decisions/0004-typescript-platform-python-evaluation.md)).
2. ~~Whether Upstash can carry the live channel.~~ Not needed for now: no Redis is used.
3. Whether a full review fits within Vercel's function time limit with the API's response times.
4. **Checked at deployment (2026-12-20):** live at https://evalproof-omega.vercel.app. Separate API route files became
   separate serverless functions with separate memory, so a session made by one route was invisible to the others; all
   API routes are now served by one handler (`src/web/app/api/[...path]/route.ts`), and a session held across repeated
   requests in testing. It can still be lost if the host recycles or adds an instance. The original concern: the website keeps sessions in server memory ([ADR 0007, amendment 1](../decisions/0007-postgres-per-session-data.md)).
   Serverless instances do not share memory, so the live site must keep requests on one instance, or sessions can
   disappear. This is checked at deployment; if Vercel cannot guarantee it, the site moves to a host that runs one
   long-lived Node process, and the move is recorded as a decision.

## 6. Live chat paused (2026-12-24)

The live site's chat is paused: the Anthropic API key and `EVALPROOF_MODEL_ACCESS` were removed from the host's
settings, and `EVALPROOF_LIVE_CHAT=paused` was set. Chat, card answers and staff approvals now return a clear "paused"
message before any model is called (`src/web/lib/live.ts`, tested in `src/web/tests/live-pause.test.ts`), and the
start page and workspace say so. Every page, the guided tour and the video stay up. A local run is unaffected: the
pause is switched on only by that host setting, and the agents and chatbot keep using `claude -p` with no key.


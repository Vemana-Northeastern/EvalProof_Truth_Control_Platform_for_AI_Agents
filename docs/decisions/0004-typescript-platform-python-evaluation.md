# ADR 0004: TypeScript platform (Next.js; NestJS replaced, amendment 1); Python only for evaluation

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-12-20 |

## Context

The product needs a production-style web application with two interfaces, a structured back end, live updates and installable developer tools. The evaluation needs statistics and data handling.

## Decision

- **Front end:** Next.js with React and TypeScript, Tailwind CSS, shadcn/ui.
- **Back end:** NestJS (TypeScript), REST plus server-sent events.
- **Shared types:** Zod schemas in `src/shared`, so the engine, API, web app, SDK and CLI agree on one contract.
- **Evaluation:** Python 3.12 in a uv-managed virtual environment, with pandas, SciPy, statsmodels and DuckDB, under
  `scripts/`.
- **Package managers:** pnpm workspaces for TypeScript and uv for Python, both with committed lockfiles.

## Alternatives considered

- **Streamlit.** Rejected: suited to data apps, not a multi-role product with authentication and live channels.
- **FastAPI for the back end.** Rejected in favour of NestJS: one language across engine, API, web app and SDK; NestJS
  modules, guards and dependency injection suit a multi-tenant API.
- **Everything in Python.** Rejected: the browser verifier, SDK and web app would need a second implementation of the
  shared contract anyway.

## Consequences

- There are two toolchains (pnpm and uv), each with its own lockfile and lint and test setup.
- The engine, written in TypeScript, can run in the API, the CLI and the browser.

## Amendment 1 (2026-12-20): one Next.js app instead of Next.js plus NestJS

**Change.** The website (`src/web`) is one Next.js app. Its route handlers (`src/web/app/api/*`) are the back end;
there is no separate NestJS service, and the `src/api` folder was never created.

**Why.**
- The review graph, engine, ledger and demo bot are already TypeScript packages, so route handlers can call them
  directly; a second service would add a network hop and a second deployment for no gain at the demo's scale.
- One app deploys as one Vercel project.

**What it costs.**
- NestJS modules, guards and dependency injection are not available; the handlers are small and tested through
  `src/web/lib/store.ts`.
- The live view polls for updates instead of using server-sent events.

**Evidence.** `src/web`, its tests (`src/web/tests/store.test.ts`), `next build`, and the working-log entry for Phases
F and G.

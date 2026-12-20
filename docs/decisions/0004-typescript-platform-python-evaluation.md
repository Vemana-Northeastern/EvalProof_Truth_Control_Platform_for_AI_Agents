# ADR 0004: TypeScript platform (Next.js + NestJS); Python only for evaluation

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

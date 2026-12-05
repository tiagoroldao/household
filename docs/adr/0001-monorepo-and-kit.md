# One repository for the household's apps, sharing a kit

Status: accepted, 2026-12-05

Basket is joined by more personal apps (a journal, chores, later more), each with its own data and MCP server, used by the same people and the same LLM clients. They live in one npm workspace:

- `apps/*`: each app a full AdonisJS + Inertia + SQLite app, deployable on its own (ADR 0001 of Basket still holds for each).
- `packages/ui`: design tokens and base components, consumed as source by each app's Vite build.
- `packages/config`: ESLint (with the colour rule) and Prettier settings.
- `packages/kit`: the household standard in code: manifest, links, token verification, sign-in through the hub, the MCP server conventions, test helpers. Compiled with `tsc` to `dist/`, so apps and Docker images use it like any package.
- `templates/app`: a working app (checked by `npm run check`, so it can't rot) that `npm run new:app` copies.

Apps outside this repository are first-class: **the contract is [the standard](../standards/household-app.md)**, not the kit. The kit is how apps here implement it; an app in another language implements the document.

## Consequences

- A change to the kit or UI reaches every app at once; `npm run check` at the root runs every workspace's checks.
- Apps don't share databases or import each other: they talk through links and the hub, as an outside app would.
- Each app keeps its own docs (`apps/<id>/docs`, `GLOSSARY.md`); shared decisions are here.

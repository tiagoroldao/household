# Basket

Self-hosted household shopping tracker; an LLM reads receipts over MCP. Overview, stack and commands: `README.md`.

- **Domain terms:** `GLOSSARY.md`. Use its words in code, UI and commits (a shopping visit is a **Trip**, never a "session").
- **Decisions:** `docs/adr/`. Read the ones touching your area before changing it; add one for a decision that is hard to reverse.
- **UI and styling:** `docs/ui.md`. Colours only from the tokens in `inertia/css/app.css`; screens built from `inertia/components/ui/`.
- **Judgement calls:** `CODING_STANDARDS.md`.
- **Deferred work and ideas:** `docs/follow-ups.md`.

## Where things go

- Business rules in `app/services/` (DB) or `shared/` (pure, used by pages too). Controllers and MCP tools stay thin: validate, call a service, return a view shape from `shared/views.ts`.
- A new screen: route in `start/routes.ts` → controller → page in `inertia/pages/`, props typed with `shared/views.ts`.
- A new MCP tool: in the area's file under `app/mcp/tools/`, calling a service; describe it for the model, and add it to the README's tool table.
- Schema changes: a new migration, then `node ace migration:run` (regenerates `database/schema.ts`, committed).

## Before committing

`npm run check` (lint, typecheck, tests) must pass; checks run locally only, there is no CI. After changing routes or controllers, run `node ace codegen` and commit `.adonisjs/`.

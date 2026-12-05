# Household

Self-hosted household apps sharing one hub for people and access; each app has an MCP server. Overview, layout and commands: `README.md`.

- **The standard:** `docs/standards/household-app.md`. Apps here implement it through `packages/kit`; change the document first when the contract changes.
- **Decisions:** `docs/adr/` for the platform, `apps/<id>/docs/adr/` for an app. Read the ones touching your area before changing it; add one for a decision that is hard to reverse.
- **UI and styling:** `docs/ui.md`. Colours only from the tokens (`packages/ui/css/tokens.css`, an app's `inertia/css/app.css`); screens built from `packages/ui/components/`.
- **Judgement calls:** `CODING_STANDARDS.md`.
- **Deferred work:** `docs/follow-ups.md` (platform), `apps/<id>/docs/follow-ups.md`.
- **Each app** has its own `README.md`, `GLOSSARY.md` (use its words in code, UI and commits) and docs.

## Where things go

- In an app: business rules in `app/services/` (DB) or `shared/` (pure, used by pages too). Controllers and MCP tools stay thin: validate, call a service, return a view shape from `shared/views.ts`. The app in the household (manifest, link types, MCP server) is `app/household.ts`.
- A new screen: route in `start/routes.ts` → controller → page in `inertia/pages/`, props typed with `shared/views.ts`.
- A new MCP tool: in the app's MCP tools, calling a service; describe it for the model; read tools get `annotations: { readOnlyHint: true }` (every other tool needs the write scope); add it to the app's README.
- Schema changes: a new migration, then `node ace migration:run` in the app (regenerates `database/schema.ts`, committed). Never let a migration rebuild a referenced SQLite table (`CODING_STANDARDS.md`).
- Code more than one app needs: `packages/kit` (server) or `packages/ui` (pages). Apps never import each other: they link (`hh://`) and go through the hub.
- A new app: `npm run new:app -- <id> "<Name>" <port>`, then follow `templates/app/README.md`. Changes to the template keep `npm run check` passing.

## Before committing

`npm run check` at the root (every workspace's lint, typecheck, tests) must pass; checks run locally only, there is no CI. After changing routes or controllers, run `node ace codegen` in the app and commit `.adonisjs/`. After changing `packages/kit`, it's rebuilt by `npm run dev` or `npm run build -w @household/kit`.

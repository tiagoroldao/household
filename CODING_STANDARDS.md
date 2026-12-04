# Coding standards

Judgement calls for every change. Mechanical rules are enforced by lint, typecheck and tests (`npm run check`, run locally before committing).

## Code

- **One source of truth.** Fixed lists (statuses, units, categories) and rules both server and pages need live once in `shared/`; pages import them.
- **Thin edges.** Controllers and MCP tools validate input and call a service; they hold no business rules. The web app and the LLM must get the same behaviour from the same service.
- **Plain shapes out.** Services return the types of `shared/views.ts` (JSON values, ISO dates), never models, so pages and MCP results stay stable when the schema changes.
- **Transactions on SQLite.** Inside `db.transaction`, every query uses the transaction client (`{ client: trx }`). SQLite has one connection: a query outside the transaction waits forever.
- **Comments say why**, and stay true when the code changes.

## UI

See `docs/ui.md`: tokens only, base components first, Tailwind in pages for layout.

## Tests

- **Behaviour at the highest seam.** Functional tests through HTTP (pages, uploads) and MCP (`tests/helpers/mcp.ts`) for rules and access; unit tests for pure modules in `shared/`.
- **Assert the specific outcome**: the stored value, the exact list, the unchanged record after a refusal.
- **No test depends on the day it runs.** Use fixed dates far from now (2037), and pass `today` to date-relative services (`recentPriceChanges`).

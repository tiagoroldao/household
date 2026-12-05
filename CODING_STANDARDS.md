# Coding standards

Judgement calls for every change, in every app. Mechanical rules are enforced by lint, typecheck and tests (`npm run check`, run locally before committing).

## Code

- **One source of truth.** Fixed lists (statuses, units, categories) and rules both server and pages need live once in `shared/`; pages import them.
- **Thin edges.** Controllers and MCP tools validate input and call a service; they hold no business rules. The web app and the LLM must get the same behaviour from the same service.
- **Link, don't copy.** A record that refers to another app's record stores its `hh://` link (and maybe a label), never a copy (docs/adr/0003-links-between-apps.md). Apps never import each other or share a database.
- **Plain shapes out.** Services return the types of `shared/views.ts` (JSON values, ISO dates), never models, so pages and MCP results stay stable when the schema changes.
- **Transactions on SQLite.** Inside `db.transaction`, every query uses the transaction client (`{ client: trx }`). SQLite has one connection: a query outside the transaction waits forever.
- **Migrations never rebuild a referenced table.** To add, drop or alter a column, SQLite (through knex) often drops and recreates the table; with foreign keys on, that runs every `ON DELETE` of the tables pointing at it (trips lose their store, products their kind). Use plain `ALTER TABLE … ADD COLUMN` / `DROP COLUMN`, or switch foreign keys off outside a transaction (`static disableTransactions = true`). Run `up` and `down` on a copy of a real database (`sqlite3 db ".backup copy"`) and check the references survive.
- **Who acts is a person id.** Records note people by their hub id (`ctx.actor.personId`), never by a name or a local account.
- **Comments say why**, and stay true when the code changes.

## UI

See `docs/ui.md`: tokens only, base components first, Tailwind in pages for layout.

## Tests

- **Behaviour at the highest seam.** Functional tests through HTTP (pages, uploads) and MCP (`tests/helpers/mcp.ts`) for rules and access; unit tests for pure modules in `shared/`.
- **Assert the specific outcome**: the stored value, the exact list, the unchanged record after a refusal.
- **No hub in tests.** `fakeHub()` from `@household/kit/testing`, then `accessToken()`, `personalToken()` and `memberSession()`; test the refusals too (another app's token, read-only scope).
- **No test depends on the day it runs.** Use fixed dates far from now (2037), and pass `today` to date-relative services (`recentPriceChanges`).

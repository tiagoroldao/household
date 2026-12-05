# AdonisJS, Inertia and Vue, on SQLite

Status: accepted, 2026-12-04

Basket began as a prototype: an Express server with a REST API, a separate Vue SPA, and hand-written SQL in one large module. It worked, but every feature touched four places (SQL, REST route, API client, view), nothing was validated or typed across the wire, and there were no tests.

It now runs on **AdonisJS 7 with Inertia and Vue 3**, the stack of the maso project:

- Controllers render pages with typed props; there is no separate REST API or client to keep in step. Routes are named and typed in the pages (`<Form route="trips.update">`, `urlFor`).
- **Lucid** migrations and models replace the hand-rolled migration array. **VineJS** validates every request. **Japa** runs unit and functional tests, over HTTP and MCP.
- Domain logic lives in `app/services/`, shared by the pages and the MCP tools; rules and view shapes the pages also need live in `shared/`.

**SQLite stays.** Basket is a single-household, self-hosted app: one file and one container, backed up by copying a folder, is worth more than a database server. Lucid keeps the code portable if that ever changes; the price queries use plain SQL that also runs on Postgres.

## Consequences

- One process serves the pages, the receipt photos and the MCP endpoint.
- Money is a float, as in the prototype (SQLite has no decimal type). Values are rounded to cents when computed. Revisit if Basket ever handles more than price comparisons (docs/follow-ups.md).
- The prototype's data is not migrated automatically (docs/follow-ups.md).

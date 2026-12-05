# Starter

A household app: its own data, pages for members, and an MCP server for their LLM clients. It follows [the household app standard](../../docs/standards/household-app.md) through `@household/kit`.

## Run it

```sh
npm install                       # from the repo root
cd apps/starter
node ace codegen                  # first: ace loads the routes and controllers
node ace migration:run
npm run dev                       # or `npm run dev` at the root: the hub and every app
```

The app signs members in through the hub, so register it there once (hub → Apps → Add, with `APP_URL`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET`.

## Where things go

| What | Where |
|---|---|
| The app in the household: name, scopes, link types, MCP server | `app/household.ts` |
| Business rules | `app/services/` (DB), `shared/` (pure, used by pages too) |
| MCP tools: thin, zod, call a service | `app/mcp/tools.ts` (a folder of files by area once it grows, as in Basket) |
| Handshake instructions and guidelines | `app/mcp/guidelines.ts` |
| Pages: route → controller → page | `start/routes.ts`, `app/controllers/`, `inertia/pages/` |
| Shapes sent to pages and MCP clients | `shared/views.ts` |
| Schema | `database/migrations/`, then `node ace migration:run` (regenerates `database/schema.ts`) |

UI: the shared components in `@household/ui/components/*` and the colour tokens only (`docs/ui.md` at the repo root).

## What the kit does for you

`householdRoutes(router, household)` in `start/routes.ts` serves:

- `/.well-known/household-app.json`, the manifest, from `app/household.ts`;
- `/mcp` and `/mcp/<token>`, checking the bearer token (a hub JWT for this app, or a personal token) and answering 401 with the protected resource metadata otherwise;
- `/links/summary?uri=hh://…`, from the `summarize` of each link type;
- `/auth/login`, `/auth/callback`, `/auth/logout`: signing in through the hub.

On the MCP server, `get_guidelines` and the `hh://<app>/guidelines` resource come for free, each link type becomes a resource template, and **every tool without `readOnlyHint: true` is a write tool**: hidden from, and refused to, clients without the write scope.

In controllers, `ctx.actor` is who acts (`personId` for records, `via` session or token). Pages behind `middleware.member()` need a signed-in member.

## Making it yours

1. Pick the id (done by `npm run new:app`), and the brand colour in `inertia/css/app.css` if you like.
2. Replace the example: `items` migration, `app/models/item.ts`, `app/services/items.ts`, `app/validators/items.ts`, `app/controllers/items_controller.ts`, `inertia/pages/items/`, `shared/views.ts`, the tools, the tests.
3. Describe it in `app/household.ts`: `description`, `scopes` (what reading and writing let a client do, in a member's words), `links` (the record types other apps may link to), `sensitivity`.
4. Write the guidelines: what keeps the data consistent, and what the model should ask the user, most important first.

## A private app

Set `sensitivity: 'private'` in `app/household.ts`, and:

- log every MCP call: `mcp.onToolCall` gets the actor, tool, arguments and whether it writes; link reads (`/links/summary`, MCP resources) go through your `summarize`, so log them there (apps/journal does);
- decide per record who may see it, from `actor.personId`, in the services (and in `summarize`);
- say in the instructions not to copy the data into other apps: link to it.

## Days

"Today" is the server's day: set `TZ` in `.env` to the household's time zone, and have tools take the day from the model (which knows the member's) rather than default to the server's when it matters.

## Tests

`npm test`. There's no hub in tests: `tests/bootstrap.ts` calls `fakeHub()`, then

- `accessToken({ scopes, audience, person })` makes a hub JWT,
- `personalToken()` a personal token,
- `memberSession()` signs a member in to pages (`.withSession(memberSession())`),

all from `@household/kit/testing`. `tests/functional/household.spec.ts` checks the standard's part; keep it passing.

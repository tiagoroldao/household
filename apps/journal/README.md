# Journal

The household's diary. Each member writes **entries** about their days, in their own words, private unless they share them with the household; their LLM client reads and writes them over MCP. It is a **private app** (`sensitivity: 'private'`): private entries are their author's only, every MCP call is logged in the **access log**, and the model is told never to copy entries elsewhere, only to link to them. It follows [the household app standard](../../docs/standards/household-app.md) through `@household/kit`.

Words: [`GLOSSARY.md`](GLOSSARY.md).

## Run it

```sh
npm install                       # from the repo root
cd apps/journal
node ace migration:run
npm run dev                       # or `npm run dev` at the root: the hub and every app
```

The app signs members in through the hub, so register it there once (hub → Apps → Add, with `APP_URL`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET` (ace commands refuse to run while it is empty).

## What's in it

| What                                                                                          | Where                                                                                    |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The app in the household: manifest, scopes, the `entry` link type, MCP server, access logging | `app/household.ts`                                                                       |
| Entries and the per-record boundary (who may see, who may change)                             | `app/services/entries.ts`                                                                |
| The access log                                                                                | `app/services/access_log.ts`                                                             |
| Rules pages share: visibilities, tags, links in a body                                        | `shared/entries.ts`                                                                      |
| MCP tools (thin: zod, then a service)                                                         | `app/mcp/tools.ts`                                                                       |
| Handshake instructions and guidelines                                                         | `app/mcp/guidelines.ts`                                                                  |
| Pages: route → controller → page                                                              | `start/routes.ts`, `app/controllers/`, `inertia/pages/`                                  |
| Shapes sent to pages and MCP clients                                                          | `shared/views.ts`                                                                        |
| Schema: `entries`, `access_log`                                                               | `database/migrations/`, then `node ace migration:run` (regenerates `database/schema.ts`) |

UI: the shared components in `@household/ui/components/*` and the colour tokens only.

### Privacy

- **Per record.** Every read in `app/services/entries.ts` goes through `visibleTo(actor)`: household entries and the actor's own. Pages, MCP tools and `summarize` (link summaries, MCP resources) all call the service, so the boundary holds everywhere; an entry the actor may not see is "No entry N", as if it didn't exist. Only the author updates or deletes.
- **Access log.** `mcp.onToolCall` records every tool call (refused ones too) with the account, person, client, tool and read/write; titles and bodies are replaced by their length. Link reads by programs (`/links/summary` with a bearer token, MCP resource reads) are logged as `read_link`. The app's own pages aren't logged.
- **Instructions** start with "Journal" and tell the model to link, never copy.

### MCP tools

| Tool             | Kind               | What it does                                                                                       |
| ---------------- | ------------------ | -------------------------------------------------------------------------------------------------- |
| `list_entries`   | read               | Entries the member may see, newest day first; filter by `from`/`to`, `person`, `tag`, `visibility` |
| `get_entry`      | read               | One entry, full body                                                                               |
| `search_entries` | read               | Words in title, body or tags                                                                       |
| `list_tags`      | read               | Tags in use, most used first                                                                       |
| `write_entry`    | write              | A new entry by the member (private by default; day defaults to today)                              |
| `update_entry`   | write              | Change the member's own entry; fields left out stay                                                |
| `delete_entry`   | write, destructive | Delete the member's own entry                                                                      |

Plus `get_guidelines`, the `hh://journal/guidelines` resource and the `hh://journal/entry/{id}` resource template from the kit. Read-only clients see only the read tools. Every entry carries its `uri`; people are person ids, with names in `names`.

### Pages

- `/`: entries by day, newest first, filtered by tag or person;
- `/entries/new`, `/entries/:id/edit`: the entry form;
- `/entries/:id`: one entry; `hh://` links in the body open through the hub (`{hub}/links/open?uri=…`);
- `/access-log`: the calls made for the signed-in member.

## Tests

`npm test` (`npm run check` for lint, typecheck and tests). There's no hub in tests: `tests/bootstrap.ts` calls `fakeHub()` with three people (`person-1`, `person-2`, the child `person-3`), and `accessToken()`, `personalToken()` and `memberSession()` from `@household/kit/testing` act as them.

- `household.spec.ts`: the standard's part (manifest, auth, read-only tools, link summaries);
- `visibility.spec.ts`: another member's private entry stays invisible over MCP, pages and link summaries;
- `access_log.spec.ts`, `entries.spec.ts`, `pages.spec.ts`; `tests/unit/` for `shared/`.

Tests use fixed days far from now (2037).

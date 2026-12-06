# Journal

The household's diary, and its record of life events that have no app of their own yet (a child's fever and the medicine given, a first tooth, a school meeting). Each member writes **entries** in their own words; each has a **facet** (the part of life it is about), structured **facts** (a temperature, a dose, a milestone), and optionally a **thread** grouping an episode across days and members. Entries are private unless shared with the adults or the household; their LLM client reads and writes them over MCP, and can move them into an app made for them when one exists ([ADR 0001](docs/adr/0001-facets-facts-threads.md)). It is a **private app** (`sensitivity: 'private'`): each entry is seen only by whom its visibility says, every MCP call is logged in the **access log**, and the model is told never to copy entries elsewhere, only to link to them. It follows [the household app standard](../../docs/standards/household-app.md) through `@household/kit`.

Words: [`GLOSSARY.md`](GLOSSARY.md). Decisions: [`docs/adr/`](docs/adr/). Deferred: [`docs/follow-ups.md`](docs/follow-ups.md).

## Run it

```sh
npm install                       # from the repo root
cd apps/journal
node ace migration:run
npm run dev                       # or `npm run dev` at the root: the hub and every app
```

The app signs members in through the hub, so register it there once (hub → Apps → Add, with `APP_URL`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET`. Until then, its pages say what's missing.

## What's in it

| What                                                                                                        | Where                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The app in the household: manifest, scopes, the `entry` and `thread` link types, MCP server, access logging | `app/household.ts`                                                                       |
| Who may see an entry or a thread (private, adults, household)                                               | `app/services/visibility.ts`                                                             |
| Entries and their facts; who may change them                                                                | `app/services/entries.ts`                                                                |
| Threads                                                                                                     | `app/services/threads.ts`                                                                |
| Moving records into another app (export, mark extracted)                                                    | `app/services/extraction.ts`                                                             |
| The fact types and their fields                                                                             | `shared/facts.ts`                                                                        |
| The access log                                                                                              | `app/services/access_log.ts`                                                             |
| Rules pages share: visibilities, facets, times, tags, links in a body                                       | `shared/entries.ts`                                                                      |
| MCP tools (thin: zod, then a service)                                                                       | `app/mcp/tools.ts`                                                                       |
| Handshake instructions and guidelines                                                                       | `app/mcp/guidelines.ts`                                                                  |
| Pages: route → controller → page                                                                            | `start/routes.ts`, `app/controllers/`, `inertia/pages/`                                  |
| Shapes sent to pages and MCP clients                                                                        | `shared/views.ts`                                                                        |
| Schema: `entries`, `facts`, `threads`, `access_log`                                                         | `database/migrations/`, then `node ace migration:run` (regenerates `database/schema.ts`) |

UI: the shared components in `@household/ui/components/*` and the colour tokens only.

### Privacy

- **Per record.** Every read of entries and threads starts from `visibleEntries` / `visibleThreads` (`app/services/visibility.ts`): household ones, adults' ones when the reader isn't a child (the hub's `isChild`), and the reader's own. Pages, MCP tools and `summarize` (link summaries, MCP resources) all call the services, so the boundary holds everywhere; an entry the actor may not see is "No entry N", as if it didn't exist. Only the author updates or deletes an entry; anyone who sees a thread adds to it.
- **Access log.** `mcp.onToolCall` records every tool call (refused ones too) with the account, person, client, tool and read/write; titles, bodies and notes are replaced by their length, facts by their types. Link reads by programs (`/links/summary` with a bearer token, MCP resource reads) are logged as `read_link`. The app's own pages aren't logged.
- **Instructions** start with "Journal" and tell the model to link, never copy.

### MCP tools

| Tool              | Kind               | What it does                                                                                                                                                                                           |
| ----------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `list_people`     | read               | The household's people and their ids (children marked)                                                                                                                                                 |
| `list_facets`     | read               | The facets, with what each covers                                                                                                                                                                      |
| `list_fact_types` | read               | The fact types and their fields, optionally for one facet                                                                                                                                              |
| `list_entries`    | read               | Entries the member may see, newest first, as summaries (or `detail: full`); filter by `from`/`to`, `facet`, `person`, `tag`, `threadId`, `factType` (or a prefix: `health`), `visibility`, `extracted` |
| `get_entry`       | read               | One entry, full body and facts                                                                                                                                                                         |
| `search_entries`  | read               | Words in title, body, tags or facts; within a facet or day range                                                                                                                                       |
| `list_tags`       | read               | Tags in use, most used first                                                                                                                                                                           |
| `write_entry`     | write              | A new entry by the member, with its facet (required), facts, time and thread (private by default; day defaults to today)                                                                               |
| `update_entry`    | write              | Change the member's own entry; fields left out stay, `facts` replaces them                                                                                                                             |
| `delete_entry`    | write, destructive | Delete the member's own entry and its facts                                                                                                                                                            |
| `list_threads`    | read               | Threads the member may see, open first; filter by `status`, `facet`, `person`                                                                                                                          |
| `get_thread`      | read               | One thread with its entries, oldest first                                                                                                                                                              |
| `open_thread`     | write              | A new thread for an episode                                                                                                                                                                            |
| `update_thread`   | write              | Close (end day defaults to the latest entry), reopen, rename, change people or notes                                                                                                                   |
| `delete_thread`   | write, destructive | Delete a thread the member opened; its entries stay                                                                                                                                                    |
| `export_entries`  | read               | Only to move records into an app made for them: entries in full with facts and threads                                                                                                                 |
| `mark_extracted`  | write              | Note the record an entry or thread became in another app (`hh://…`), or undo it                                                                                                                        |

Plus `get_guidelines`, the `hh://journal/guidelines` resource and the `hh://journal/entry/{id}` and `hh://journal/thread/{id}` resource templates from the kit. Read-only clients see only the read tools. Every entry carries its `uri`; people are person ids, with names in `names`.

### Pages

- `/`: entries by day, newest first, filtered by facet, tag or person;
- `/entries/new` (`?thread=<id>` to start in a thread), `/entries/:id/edit`: the entry form (facts are written over MCP only, for now);
- `/entries/:id`: one entry with its facts; `hh://` links in the body open through the hub (`{hub}/links/open?uri=…`);
- `/threads`, `/threads/new`, `/threads/:id`: threads, opening one, one thread's entries (add an entry, close, reopen, delete);
- `/access-log`: the calls made for the signed-in member.

## Tests

`npm test` (`npm run check` for lint, typecheck and tests). There's no hub in tests: `tests/bootstrap.ts` calls `fakeHub()` with three people (`person-1`, `person-2`, the child `person-3`), and `accessToken()`, `personalToken()` and `memberSession()` from `@household/kit/testing` act as them.

- `household.spec.ts`: the standard's part (manifest, auth, read-only tools, link summaries);
- `visibility.spec.ts`: another member's private entry stays invisible over MCP, pages and link summaries;
- `facts.spec.ts`: facets, facts and their checks, the adults visibility;
- `threads.spec.ts`: threads shared between members, extraction;
- `access_log.spec.ts`, `entries.spec.ts`, `pages.spec.ts`; `tests/unit/` for `shared/`.

Tests use fixed days far from now (2037).

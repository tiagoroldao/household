# Chores

The household's chores: who does what, when it's due, and what's been done. Members use its pages (mostly on a phone); their LLM clients use its MCP server ("Ana took the bins out", "what's overdue?", "water the plants every 3 days"). It follows [the household app standard](../../docs/standards/household-app.md) through `@household/kit`, with `sensitivity: normal`.

Words: [GLOSSARY.md](GLOSSARY.md) (Chore, Schedule, Completion, Skip, Due, Category, Tag…). Decisions: [docs/adr/](docs/adr/). People are the hub's: children are people too and get chores.

## Run it

```sh
npm install                       # from the repo root
cd apps/chores
node ace migration:run
npm run dev                       # or `npm run dev` at the root: the hub and every app
```

The app signs members in through the hub, so register it there once (hub → Apps → Add, with `APP_URL`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET`. Until then, its pages say what's missing.

"Today" is the server's day: set `TZ` in `.env` to the household's time zone.

## Commands

| Command            | What it does                                                   |
| ------------------ | -------------------------------------------------------------- |
| `npm run dev`      | Server with hot reload, Vite for the pages                     |
| `npm test`         | Unit tests (schedules, tags) and functional tests (MCP, pages) |
| `npm run check`    | Lint, typecheck (`tsc` and `vue-tsc`) and tests                |
| `node ace codegen` | Regenerates the route registry and page types in `.adonisjs/`  |

## Data

| Table         | What                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chores`      | title, notes, `assignee` (person id, null: anyone), `category_id` (null: none), `schedule` (JSON), `next_due`, `notice_days` (0: on the due day), `archived_at` |
| `categories`  | `name` (unique whatever its case)                                                                                                                               |
| `chore_tags`  | `chore_id`, `tag` (normalised, `shared/tags.ts`)                                                                                                                |
| `completions` | `chore_id`, `person_id` (who did it), `day`, `note`, `recorded_by`                                                                                              |

A schedule is `{ kind: 'once', day }`, `{ kind: 'every', count, unit: 'days' | 'weeks' | 'months', fromLastDone, anchor? }` (regular from its `anchor`, or counted from when it was last done: [ADR 0001](docs/adr/0001-regular-or-from-last-done-timing.md)), `{ kind: 'weekly', weekdays: ['mon', 'thu'] }` or `{ kind: 'monthly', dayOfMonth }`. The rules (next due day, after completing or skipping, in words) are pure functions in `shared/schedules.ts`, unit-tested in `tests/unit/schedules.spec.ts`; the services store the next due day they compute.

## MCP tools

Every chore returned carries its `uri` (`hh://chores/chore/<id>`), its `category` (`{ id, name }` or null), `tags`, `noticeDays` and `status` (`soon`: needs attention); people are ids with names (`{ id, name }`). Chore tools take a category by name: an unknown one is refused with the list of existing ones. Write tools are hidden from, and refused to, clients without `chores:write`.

| Tool              | Kind        | What                                                                                                                                                                            |
| ----------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_guidelines`  | read        | The guidelines (from the kit)                                                                                                                                                   |
| `list_people`     | read        | The household's people and their ids                                                                                                                                            |
| `list_chores`     | read        | Active chores by due day: `due` overdue / today / soon / within `withinDays` / all, `assignee` (an id, or `anyone`), `category` (a name, or `none`), `tag`; and the tags in use |
| `get_chore`       | read        | One chore with its recent completions                                                                                                                                           |
| `chore_history`   | read        | Completions over a period, by person and chore, with a count per person                                                                                                         |
| `list_categories` | read        | The categories, with how many chores each has                                                                                                                                   |
| `create_chore`    | write       | A chore with its schedule, category, tags, `noticeDays`; first due from the schedule unless `nextDue` is given, or one period after `lastDone`                                  |
| `update_chore`    | write       | Changes what is given; a new schedule recomputes the next due day; tags given replace the chore's                                                                               |
| `complete_chore`  | write       | Who did it (the member by default), the day (today by default), a note                                                                                                          |
| `skip_chore`      | write       | Moves to the next occurrence without a completion ("not needed yet": restarts the period, when counted from last done)                                                          |
| `archive_chore`   | write       | Archives (or restores, `archived: false`)                                                                                                                                       |
| `delete_chore`    | destructive | Deletes a chore and its history                                                                                                                                                 |
| `create_category` | write       | Adds a category (the guidelines say to ask the user first)                                                                                                                      |
| `rename_category` | write       | Renames a category                                                                                                                                                              |
| `delete_category` | destructive | Deletes a category; its chores stay, uncategorised (the result says how many)                                                                                                   |

Link type: `chore` → `/chores/{id}`.

## Pages

| Route              | Page                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `/`                | Today: overdue, due today, needing attention, next 7 days; a check opens "who did it?" (one tap), or Skip / Not needed yet |
| `/chores`          | Every active chore by assignee; archived ones at the end. `?category=<id>\|none&tag=<tag>` filters                         |
| `/categories`      | The categories: add, rename, delete (says how many chores it leaves uncategorised)                                         |
| `/chores/new`      | New chore, with the schedule picker                                                                                        |
| `/chores/:id`      | A chore: next due, last done, mark done (who, when, note), skip, history, archive, delete                                  |
| `/chores/:id/edit` | Edit, same form                                                                                                            |

## Where things go

| What                                                   | Where                                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| The app in the household: scopes, link types, MCP      | `app/household.ts`                                                                |
| Schedule, day and tag rules (pure, pages use them too) | `shared/schedules.ts`, `shared/days.ts`, `shared/tags.ts`                         |
| Business rules (DB)                                    | `app/services/chores.ts`, `app/services/categories.ts`, `app/services/people.ts`  |
| MCP tools (thin, zod, call a service)                  | `app/mcp/tools.ts`                                                                |
| Handshake instructions and guidelines                  | `app/mcp/guidelines.ts`                                                           |
| Pages: route → controller → validator → page           | `start/routes.ts`, `app/controllers/`, `app/validators/`, `inertia/pages/chores/` |
| Shapes sent to pages and MCP clients                   | `shared/views.ts`                                                                 |
| Schema                                                 | `database/migrations/`, then `node ace migration:run`                             |

A refused request (an unknown person, completing an archived chore) throws `RuleError` (`app/exceptions/rule_error.ts`): MCP tools return its message as a tool error, pages flash it.

UI: the shared components in `@household/ui/components/*` and the colour tokens only (`docs/ui.md` at the repo root).

## Tests

`npm test`. There's no hub in tests: `tests/bootstrap.ts` calls `fakeHub()` with two people (a member and a child), then `accessToken()`, `personalToken()` and `memberSession()` from `@household/kit/testing` act as members. Date-relative tests compute their days from the server's today, so they pass on any day; the schedule unit tests use fixed dates in 2037.

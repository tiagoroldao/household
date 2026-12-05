# Chores

The household's chores: who does what, when it's due, and what's been done. Members use its pages (mostly on a phone); their LLM clients use its MCP server ("Ana took the bins out", "what's overdue?", "water the plants every 3 days"). It follows [the household app standard](../../docs/standards/household-app.md) through `@household/kit`, with `sensitivity: normal`.

Words: [GLOSSARY.md](GLOSSARY.md) (Chore, Schedule, Completion, Skip, Due…). People are the hub's: children are people too and get chores.

## Run it

```sh
npm install                       # from the repo root
cd apps/chores
node ace migration:run
npm run dev                       # or `npm run dev` at the root: the hub and every app
```

The app signs members in through the hub, so register it there once (hub → Apps → Add, with `APP_URL`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET`. `ace` commands need it set too (any value will do before registering: `HUB_CLIENT_SECRET=dev node ace …`).

"Today" is the server's day: set `TZ` in `.env` to the household's time zone.

## Commands

| Command            | What it does                                                  |
| ------------------ | ------------------------------------------------------------- |
| `npm run dev`      | Server with hot reload, Vite for the pages                    |
| `npm test`         | Unit tests (schedules) and functional tests (MCP, pages)      |
| `npm run check`    | Lint, typecheck (`tsc` and `vue-tsc`) and tests               |
| `node ace codegen` | Regenerates the route registry and page types in `.adonisjs/` |

## Data

| Table         | What                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `chores`      | title, notes, `assignee` (person id, null: anyone), `schedule` (JSON), `next_due`, `archived_at` |
| `completions` | `chore_id`, `person_id` (who did it), `day`, `note`, `recorded_by`                               |

A schedule is `{ kind: 'once', day }`, `{ kind: 'interval', days }`, `{ kind: 'weekly', weekdays: ['mon', 'thu'] }` or `{ kind: 'monthly', dayOfMonth }`. The rules (next due day, after completing or skipping, in words) are pure functions in `shared/schedules.ts`, unit-tested in `tests/unit/schedules.spec.ts`; the services store the next due day they compute.

## MCP tools

Every chore returned carries its `uri` (`hh://chores/chore/<id>`); people are ids with names (`{ id, name }`). Write tools are hidden from, and refused to, clients without `chores:write`.

| Tool             | Kind        | What                                                                                                         |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------ |
| `get_guidelines` | read        | The guidelines (from the kit)                                                                                |
| `list_people`    | read        | The household's people and their ids                                                                         |
| `list_chores`    | read        | Active chores by due day: `due` overdue / today / within `withinDays` / all, `assignee` (an id, or `anyone`) |
| `get_chore`      | read        | One chore with its recent completions                                                                        |
| `chore_history`  | read        | Completions over a period, by person and chore, with a count per person                                      |
| `create_chore`   | write       | A chore with its schedule; first due from the schedule unless `nextDue` is given                             |
| `update_chore`   | write       | Changes what is given; a new schedule recomputes the next due day                                            |
| `complete_chore` | write       | Who did it (the member by default), the day (today by default), a note                                       |
| `skip_chore`     | write       | Moves to the next occurrence without a completion                                                            |
| `archive_chore`  | write       | Archives (or restores, `archived: false`)                                                                    |
| `delete_chore`   | destructive | Deletes a chore and its history                                                                              |

Link type: `chore` → `/chores/{id}`.

## Pages

| Route              | Page                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `/`                | Today: overdue, due today, next 7 days; a check opens "who did it?" (one tap), or Skip    |
| `/chores`          | Every active chore by assignee; archived ones at the end                                  |
| `/chores/new`      | New chore, with the schedule picker                                                       |
| `/chores/:id`      | A chore: next due, last done, mark done (who, when, note), skip, history, archive, delete |
| `/chores/:id/edit` | Edit, same form                                                                           |

## Where things go

| What                                              | Where                                                                             |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| The app in the household: scopes, link types, MCP | `app/household.ts`                                                                |
| Schedule and day rules (pure, pages use them too) | `shared/schedules.ts`, `shared/days.ts`                                           |
| Business rules (DB)                               | `app/services/chores.ts`, `app/services/people.ts`                                |
| MCP tools (thin, zod, call a service)             | `app/mcp/tools.ts`                                                                |
| Handshake instructions and guidelines             | `app/mcp/guidelines.ts`                                                           |
| Pages: route → controller → validator → page      | `start/routes.ts`, `app/controllers/`, `app/validators/`, `inertia/pages/chores/` |
| Shapes sent to pages and MCP clients              | `shared/views.ts`                                                                 |
| Schema                                            | `database/migrations/`, then `node ace migration:run`                             |

A refused request (an unknown person, completing an archived chore) throws `RuleError` (`app/exceptions/rule_error.ts`): MCP tools return its message as a tool error, pages flash it.

UI: the shared components in `@household/ui/components/*` and the colour tokens only (`docs/ui.md` at the repo root).

## Tests

`npm test`. There's no hub in tests: `tests/bootstrap.ts` calls `fakeHub()` with two people (a member and a child), then `accessToken()`, `personalToken()` and `memberSession()` from `@household/kit/testing` act as members. Date-relative tests compute their days from the server's today, so they pass on any day; the schedule unit tests use fixed dates in 2037.

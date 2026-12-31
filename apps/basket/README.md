# Basket

One of the household's apps (see the [repository README](../../README.md)): a small self-hosted app for household shopping. It keeps shopping lists, records shopping trips with receipt photos, and tracks prices across stores.

**The app doesn't read receipts itself.** An LLM does that work through MCP. Basket stores the data and gives the model the tools it needs: it serves the receipt photo, suggests matches against products it already knows, saves the parsed lines and works out the price analysis. The server needs no LLM API key and no OCR engine (ADR 0002).

```
 phone (PWA)                         Basket                                LLM client (Claude…)
 ───────────                         ──────                                ────────────────────
 Snap receipt ──► POST /trips ──►    trip + receipt [to_parse]
                                     SQLite + receipt photos   ◄── /mcp ── list_pending_receipts
                                                                           get_receipt_image (sees photo)
                                                                           find_store / match_receipt_lines
                                                                           save_parsed_receipt
                                     price report  ──────────────────────► "milk +6.7% vs last week,
 sees items, ▲/▼, savings ◄──────                                           14% cheaper at Lidl"
```

- Vocabulary: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)
- UI and styling: [docs/ui.md](../../docs/ui.md)
- Deferred work and ideas: [docs/follow-ups.md](docs/follow-ups.md)

## Features

- **Trips:** start one from the app or the LLM, link a shopping list, attach one or more receipt photos. A trip's status goes from `open` to `to_parse`, then `parsed`, then `reviewed`.
- **Receipts read by the LLM:** tall receipts are sent as overlapping slices so small print stays readable. Each chain learns **receipt names**, so a line like `LATTE PS GRANAROLO 1L` is recognised the next time it appears, with notes for what the receipt doesn't print ("XXL = size 7"). A line that contradicts one is flagged for the user, never silently relearnt. A text that can mean several products is **ambiguous**: the LLM must work out or ask which one it is. A text that varies (a weight printed in the line) is recognised by a **pattern**: `PANE T. 0 MANTOVANA *` ([ADR 0009](docs/adr/0009-ambiguous-receipt-names-and-patterns.md)).
- **Product catalogue:** generic name, brand, category and package size. Prices are **normalised per kg, per litre or per piece**, so pack sizes compare. Duplicates can be merged.
- **Kinds:** products the household would swap for one another ("Basmati rice") form a kind, so the rice bought at one chain compares with whatever is bought at another: the usual product at each store, and the cheapest there in the last 6 months.
- **Price analysis:** changes since the last purchase at the same store (promotions flagged), cheaper prices seen at other stores and the possible saving, "where should I shop this list?" by store and as a cheapest split, spending by store, category and month.
- **Shopping lists:** items link to a product, or to a kind when any brand will do. A parsed receipt ticks off what was bought.
- **The household's members:** everyone signs in through the household hub and sees the same data. MCP clients connect with OAuth through the hub, or with a personal token made there ([ADR 0003](docs/adr/0003-household-accounts-and-access-tokens.md) is superseded by the [platform's](../../docs/adr/0002-hub-as-identity-provider.md)).
- **Links:** trips, products, kinds and lists have household links (`hh://basket/trip/12`) that other apps store and the hub resolves.
- **PWA:** installable on a phone, opens the camera directly, light and dark.

## Stack

AdonisJS 7 with Inertia and Vue 3, Lucid on SQLite, VineJS validation, Japa tests, Tailwind CSS v4 on design tokens. The MCP server uses the official TypeScript SDK over stateless Streamable HTTP. One container, one volume ([ADR 0001](docs/adr/0001-adonisjs-inertia-sqlite.md)).

## Development

Requires Node 24, and the hub running (the repository README says how to run everything with `npm run dev` at the root).

```sh
npm ci                     # at the repository root
cd apps/basket
cp .env.example .env
node ace generate:key      # fills APP_KEY
node ace migration:run
npm run dev                # http://localhost:3333
```

Register Basket in the hub (Apps → Add, `http://localhost:3333`) and put the secret it shows in `.env` as `HUB_CLIENT_SECRET`. Pages send you to the hub to sign in.

| Command             | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `npm run dev`       | Server with hot reload, Vite for the pages                    |
| `npm test`          | All tests (`node ace test unit`, `node ace test functional`)  |
| `npm run lint`      | ESLint and Prettier (`npm run format` fixes formatting)       |
| `npm run typecheck` | `tsc` for the server, `vue-tsc` for the pages                 |
| `npm run check`     | Lint, typecheck and tests: run before committing (no CI)      |
| `npm run build`     | Production build in `build/`                                  |
| `node ace codegen`  | Regenerates the route registry and page types in `.adonisjs/` |

The generated files in `.adonisjs/` and `database/schema.ts` are committed. `npm run dev` keeps `.adonisjs/` current; after changing migrations, `node ace migration:run` regenerates `database/schema.ts`.

### Trying the MCP tools

Make a personal token in the hub (Access, with Basket: read and change), then run `npx @modelcontextprotocol/inspector` and connect to `http://localhost:3333/mcp/<token>`. Or connect without a token and let the inspector sign in through the hub (OAuth).

### Layout

```
app/
  controllers/     HTTP: Inertia pages, receipt photos, the MCP endpoint
  mcp/             MCP server: instructions, tools by area, prompts
  services/        Domain logic shared by the pages and the MCP tools
  models/          Lucid models (on the generated database/schema.ts)
  validators/      VineJS validators for every request
  household.ts     Basket in the household: manifest, link types, MCP server
  middleware/      Inertia (sign-in and MCP auth come from @household/kit)
shared/            Rules and types used by both server and pages: statuses,
                   matching, unit prices, the view shapes (shared/views.ts)
inertia/
  css/app.css      The shared tokens (@household/ui), plus Basket's price colours
  components/      App components (Page, StatusBadge, PriceChart…); base ones
                   come from @household/ui
  layouts/         App shell with the tab bar; sign-in layout
  pages/           One Vue page per screen
database/          Migrations, generated schema
tests/             unit/ (pure rules) and functional/ (HTTP and MCP)
```

A request flows **route → controller → validator → service → view shape (`shared/views.ts`) → page**. MCP tools call the same services, so the web app and the LLM always apply the same rules.

## Running it

With the rest of the household: see the repository README (`compose.yaml` at the root). Basket keeps its SQLite database and receipt photos in its data volume.

## Connecting an LLM (MCP)

The endpoint uses **Streamable HTTP** and is stateless, at `https://basket.example.com/mcp`.

| Client                                                 | How it connects                                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Clients with MCP OAuth (claude.ai, Claude Code…)       | The URL alone: the client signs you in through the hub, you choose read or change |
| Clients that only take a URL, without OAuth            | `https://basket.example.com/mcp/<personal token>`                                 |
| Clients that send headers                              | `https://basket.example.com/mcp` + `Authorization: Bearer <personal token>`       |

Personal tokens are made in the hub (Access). **Claude** (web, desktop or mobile): Settings → Connectors → _Add custom connector_, and paste the URL. **Claude Code**: `claude mcp add --transport http basket https://basket.example.com/mcp`.

Things to ask:

- "Process my pending Basket receipts." (also the `process_receipts` prompt)
- "Add eggs, parmesan and 2 kg of oranges to my weekly list."
- "Where should I do this week's shopping?" (the `plan_shopping` prompt)
- "Which prices went up the most in the last two months?"
- "I'm at Esselunga now, start a trip with the weekly list."
- _(pasting a receipt photo into the chat)_ "Record this as today's Lidl trip." `save_parsed_receipt` also takes a `tripId` with no stored photo.

### Tools

| Area           | Tools                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Overview       | `get_overview`                                                                                                   |
| Receipts       | `list_pending_receipts`, `get_receipt_image`, `save_parsed_receipt`, `mark_receipt`                              |
| Trips          | `create_trip`, `list_trips`, `get_trip`, `update_trip`, `update_purchase`                                        |
| Guidelines     | `get_guidelines`                                                                                                 |
| Stores         | `find_store`, `create_store`, `update_store`, `list_chains`, `update_chain`                                      |
| Receipt names  | `set_receipt_name`, `list_receipt_names`, `remove_receipt_name`                                                  |
| Products       | `match_receipt_lines`, `search_products`, `create_product`, `update_product`, `merge_products`                   |
| Kinds          | `list_kinds`, `create_kind`, `update_kind`, `merge_kinds`, `list_kind_merges`, `unmerge_kind`, `get_kind_prices` |
| Prices         | `get_product_prices`, `trip_price_report`, `price_changes`, `compare_stores`, `spending_summary`                 |
| Shopping lists | `get_lists`, `get_list`, `create_list`, `add_list_items`, `update_list_item`, `remove_list_item`, `archive_list` |

The server sends the receipt procedure during the handshake (`app/mcp/instructions.ts`), and asks the model to read the **guidelines** first (`get_guidelines`, also the `hh://basket/guidelines` resource; `app/mcp/guidelines.ts`). Clients with only the read scope see only the read tools. Many models and sessions write to the same Basket; the guidelines keep their data consistent: variants are separate products, weights are never invented, unclear lines are asked about, and what the user explains is recorded (receipt name notes, chain notes) for the next session.

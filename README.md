# Basket

A small self-hosted app for household shopping. It keeps shopping lists, records shopping trips with receipt photos, and tracks prices across stores.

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
- UI and styling: [docs/ui.md](docs/ui.md)
- Deferred work and ideas: [docs/follow-ups.md](docs/follow-ups.md)

## Features

- **Trips:** start one from the app or the LLM, link a shopping list, attach one or more receipt photos. A trip's status goes from `open` to `to_parse`, then `parsed`, then `reviewed`.
- **Receipts read by the LLM:** tall receipts are sent as overlapping slices so small print stays readable. Each chain learns **receipt names**, so a line like `LATTE PS GRANAROLO 1L` is recognised the next time it appears, with notes for what the receipt doesn't print ("XXL = size 7"). A line that contradicts one is flagged for the user, never silently relearnt.
- **Product catalogue:** generic name, brand, category and package size. Prices are **normalised per kg, per litre or per piece**, so pack sizes compare. Duplicates can be merged.
- **Kinds:** products the household would swap for one another ("Basmati rice") form a kind, so the rice bought at one chain compares with whatever is bought at another: the usual product at each store, and the cheapest there in the last 6 months.
- **Price analysis:** changes since the last purchase at the same store (promotions flagged), cheaper prices seen at other stores and the possible saving, "where should I shop this list?" by store and as a cheapest split, spending by store, category and month.
- **Shopping lists:** items link to a product, or to a kind when any brand will do. A parsed receipt ticks off what was bought.
- **Household accounts:** every member signs in and sees the same data. Each member creates access tokens for their MCP clients.
- **PWA:** installable on a phone, opens the camera directly, light and dark.

## Stack

AdonisJS 7 with Inertia and Vue 3, Lucid on SQLite, VineJS validation, Japa tests, Tailwind CSS v4 on design tokens. The MCP server uses the official TypeScript SDK over stateless Streamable HTTP. One container, one volume ([ADR 0001](docs/adr/0001-adonisjs-inertia-sqlite.md)).

## Development

Requires Node 24.

```sh
cp .env.example .env
node ace generate:key      # fills APP_KEY
npm ci
node ace migration:run
npm run dev                # http://localhost:3333
```

On a fresh database every page leads to `/setup`, which creates the first household member.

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

Sign in, open **More**, and create an access token. Then run `npx @modelcontextprotocol/inspector` and connect to the connector URL shown, `http://localhost:3333/mcp/<token>`.

### Layout

```
app/
  controllers/     HTTP: Inertia pages, receipt photos, the MCP endpoint
  mcp/             MCP server: instructions, tools by area, prompts
  services/        Domain logic shared by the pages and the MCP tools
  models/          Lucid models (on the generated database/schema.ts)
  validators/      VineJS validators for every request
  middleware/      Auth (session for pages, access token for MCP), Inertia
shared/            Rules and types used by both server and pages: statuses,
                   matching, unit prices, the view shapes (shared/views.ts)
inertia/
  css/app.css      Design tokens: the only place colours are defined
  components/ui/   Base components (Button, Card, List…)
  components/      App components (Page, StatusBadge, PriceChart…)
  layouts/         App shell with the tab bar; sign-in layout
  pages/           One Vue page per screen
database/          Migrations, generated schema
tests/             unit/ (pure rules) and functional/ (HTTP and MCP)
```

A request flows **route → controller → validator → service → view shape (`shared/views.ts`) → page**. MCP tools call the same services, so the web app and the LLM always apply the same rules.

## Running it

```sh
echo "APP_KEY=$(openssl rand -base64 32)" > .env
docker compose up -d --build
```

The app runs on port 3333. The container applies pending migrations when it starts. Everything it keeps (the SQLite database and the receipt photos) is in `./data`, so back up that folder.

### HTTPS

The phone camera, installing the PWA, and remote MCP clients such as claude.ai all need HTTPS. Put Basket behind any reverse proxy, Caddy for example:

```
basket.example.com {
    reverse_proxy localhost:3333
}
```

A Cloudflare Tunnel or Tailscale Funnel works too, without opening ports. Set `APP_URL` to the public address.

## Connecting an LLM (MCP)

The endpoint uses **Streamable HTTP** and is stateless. Create a token in **More → Connect an AI assistant**, then:

| Client                                                           | URL                                                                |
| ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| Clients that only take a URL (claude.ai / Claude app connectors) | `https://basket.example.com/mcp/<token>`                           |
| Clients that support headers                                     | `https://basket.example.com/mcp` + `Authorization: Bearer <token>` |

**Claude** (web, desktop or mobile): Settings → Connectors → _Add custom connector_, and paste the URL. **Claude Code**: `claude mcp add --transport http basket https://basket.example.com/mcp --header "Authorization: Bearer <token>"`.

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
| Stores         | `find_store`, `create_store`, `update_store`                                                                     |
| Products       | `match_receipt_lines`, `search_products`, `create_product`, `update_product`, `merge_products`                   |
| Prices         | `get_product_prices`, `trip_price_report`, `price_changes`, `compare_stores`, `spending_summary`                 |
| Shopping lists | `get_lists`, `get_list`, `create_list`, `add_list_items`, `update_list_item`, `remove_list_item`, `archive_list` |

The server sends the receipt procedure during the handshake (`app/mcp/instructions.ts`), and asks the model to read the **guidelines** first (`get_guidelines`, also the `basket://guidelines` resource; `app/mcp/guidelines.ts`). Many models and sessions write to the same Basket; the guidelines keep their data consistent: variants are separate products, weights are never invented, unclear lines are asked about, and what the user explains is recorded (receipt name notes, chain notes) for the next session.

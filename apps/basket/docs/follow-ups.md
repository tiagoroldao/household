# Follow-ups

Work deferred on purpose, and ideas. Move an entry to an issue when it is picked up.

## From the restructure (2026-12-04)

- **Import the prototype's data.** The prototype's SQLite file (`data/basket.db`, tables `sessions` → `trips`, `lists` → `shopping_lists`, `list_items.list_id` → `shopping_list_id`) is not migrated automatically. A one-off `node ace` command could copy it over.
- **Browser tests.** The suites are unit and functional (HTTP, MCP). A Playwright smoke test per main flow (snap a receipt, tick a list) would cover the pages themselves.
- **Money as decimals.** Prices are floats rounded to cents (ADR 0001). Fine for comparisons; revisit before any totals are relied on for accounting.
- **Sign-in throttling.** The login form has no rate limit (`@adonisjs/limiter`), worth adding before exposing Basket to the internet.
- **Members management.** Members can be added but not removed or edited, and passwords can't be changed from the app.
- **Editing receipt names and chain notes in the app.** The product and stores pages show them; changing them is MCP-only for now.
- **Own brands, later (ADR 0007).** Shopping list estimates that price an own-brand item at other chains with their own brand; editing a chain's own brands in the app (MCP-only for now).
- **Merging chains.** Two chains created for the same brand ("Emisfero", "Emisfero Iper") can't be merged yet.
- **Kinds, later (ADR 0006).** A parent level ("Rice" > "Basmati rice"); excluding products from a kind's cheapest; list estimates that account for package sizes (today a kind is priced with the usual package at each store).
- **Design.** The UI is a clean placeholder on tokens (docs/ui.md), to be redesigned.

## Ideas (from the prototype)

- Scheduled parsing: a scheduled Claude task every evening processes pending receipts and sends a summary.
- Barcode / EAN on products, for scanning in the store.
- Store flyers (offers) as "future" price observations.
- MCP OAuth instead of URL tokens, for clients that support it.

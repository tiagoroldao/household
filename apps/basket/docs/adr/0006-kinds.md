# Kinds: comparing what we shop for, not only what we bought

Status: accepted, 2026-12-04

Prices were compared per product: the Scotti Basmati we buy at Emisfero and the Lidl Basmati we buy at Lidl never met. Comparing stores means comparing what the household shops for, whatever the brand.

A **kind** (`kinds`) is what the household shops for: "Basmati rice", "Whole milk". It groups the products that are interchangeable **for this household**, and has a **basis** (per kg, per l or per piece) on which they compare.

- **One level.** A product belongs to at most one kind (`products.kind_id`). No hierarchy ("Rice" > "Basmati rice") for now. A kind is not a category: categories (Pantry, Dairy…) stay for spending summaries.
- **Comparable on the basis only.** A product's purchases count for its kind when their normalised price is on the kind's basis: a package size, or a weight for loose goods, is needed for per-kg and per-litre kinds. Purchases on another basis are left out, and listed, rather than compared wrongly.
- **Two prices per store:**
  - **usual**: the latest purchase of the kind at that store, whichever product, whenever;
  - **cheapest**: the lowest normalised price of the kind at that store **in the last 6 months** (`CHEAPEST_WINDOW_DAYS`), so a product not bought for a long time drops out.
    The cheapest store is the one with the lowest _cheapest_; both are shown, so "20% cheaper" can be read as same quality or not.
- **Trip reports compare at kind level.** A line's "best elsewhere" is the cheapest of its kind at another store in the window, naming the product and whether it is the same one. "Price rises" stay per product: a brand's own price change is a different fact. Lines with no kind compare per product, as before.
- **Shopping list items name a product or a kind.** A product when that one is wanted; a kind when any brand will do. Store estimates for a kind use the _usual_ product's price at each store, the cheapest split uses the store with the lowest usual price per unit, and a bought product of the kind ticks the item.
- **Whether the brand matters** is part of a kind (`brand_matters`): true when the brand is part of what it is (a soda), false when any brand will do (Grana Padano), null until the household says. It tells the LLM whether to find out a brand the receipt doesn't print (true), leave it empty (false), or ask once whether it matters (null).
- **No exclusions** for now: a kind's cheapest is any product of the kind.
- **Kinds are assigned by whoever creates the product**: the guidelines (ADR 0005) ask the LLM to reuse an existing kind (`list_kinds`), create one when needed, and ask the user when unsure. Members can change a product's kind in the app.

## Consequences

- Price comparisons are only as good as package sizes and weights: a per-kg kind can't use a product with no size. The kind's page lists those products.
- Store estimates for a list mix package sizes when the usual products differ (a 500 g pack at one store, 1 kg at another). Totals are indicative; the per-unit prices are the comparison.
- Adding `kind_id` to `products` and `list_items` uses plain `ALTER TABLE`, as in ADR 0004: a table rebuild with foreign keys on would cascade.

# Own brands: comparing a supermarket's brand with the other supermarkets'

Status: accepted, 2026-12-08

Comparing a line elsewhere took the cheapest product of its kind (ADR 0006), whatever the brand. That is right when any brand will do, but not in two cases the household cares about:

- **A brand that matters** (milk: Lattebusche). The question is whether Lattebusche is cheaper at another chain, not whether some other milk is.
- **A supermarket's own brand** (Selex at Emisfero, Consiglia at Cadoro). Selex isn't sold at Cadoro: its counterpart there is Consiglia. Own brands are compared with each other, across brands.

Decisions:

- **A chain has own brands** (`chains.own_brands`, a JSON list of names). A list, because one brand can belong to several chains (Selex is the brand of a buying group: Emisfero, Famila, A&O…) and a chain can have several lines (Selex, Saper di Sapori). A product is own-brand when its brand, spaces and case ignored, is some chain's own brand. Its brand stays a plain name (`products.brand`), as before.
- **What a line compares with** (`shared/comparisons.ts`), in this order:
  1. no kind, or a price not on the kind's basis: the **product** itself;
  2. an own brand: the **own brands** of the kind at other stores, each counted only where it is that store's chain's own brand (Consiglia at Cadoro; Selex at Famila too). This holds even when the kind's brand matters: an own brand is the household's choice of "the supermarket's one";
  3. the kind's brand matters: the **same brand** of the kind, any package size, per the kind's basis (the product itself when the brand isn't known);
  4. otherwise, the **kind**: any of its products (ADR 0006).
  The trip report says which (`bestElsewhere.compared`) and names the brand it found.
- **A kind's prices show each store's own-brand price**: the cheapest of the chain's own brands in the window, next to the usual and the cheapest.
- **Own brands are set over MCP** (`update_chain`, like chain notes); the stores page shows them. The guidelines ask the LLM to record an own brand by its name and add it to the chain once the user confirms it.

## Consequences

- Shopping list estimates still price a product item only at stores where that product was bought; a Selex item isn't yet priced at Cadoro with Consiglia (docs/follow-ups.md).
- A product whose brand isn't recorded can't be recognised as own-brand: receipts often omit the brand on own-brand lines, so the guidelines ask for it.
- `own_brands` is added with plain `ALTER TABLE`, and dropped with native `DROP COLUMN` (ADR 0004).

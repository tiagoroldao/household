# Glossary

The words Basket uses, in code, in the interface and in the MCP tools.

**Household**: the people sharing one Basket. Every **member** sees and edits the same data; an account exists to sign in and to own access tokens.
_Avoid_: user (in the interface), tenant.

**Trip** (`trips`): one visit to a store, with its receipt photos and the lines read from them. It may be linked to a Shopping list, which it ticks off. Its status follows its receipts: `open` (no receipt), `to_parse` (a receipt waits for the LLM), `parsed` (lines saved), `reviewed` (a member confirmed them; set by hand only).
_Avoid_: session (it collides with the HTTP session), visit, shop.

**Receipt** (`receipts`): a photo of a till receipt, attached to a Trip. Status: `to_parse`, `parsed`, or `error` (unreadable, or not a receipt).

**Purchase** (`purchases`): one line of a receipt: what was bought (`rawText`, as printed), how much (`quantity` in pieces, or kg / l for loose goods), the price per unit before discount (`unitPrice`), the discount, and what was paid (`lineTotal`, after discount). Linked to a Product when matched.
_Avoid_: item (that is a Shopping list's), line item.

**Product** (`products`): a catalogue entry: a generic, readable name ("Whole milk"), a brand, a category and a package size, so prices compare per kg, per litre or per piece. Variants that compare differently (nappy sizes, flavours) are separate products.
_Avoid_: article, SKU.

**Kind** (`kinds`): what the household shops for ("Basmati rice", "Whole milk"), whatever the brand: the products it would swap for one another. Prices compare across stores by kind, per its **basis** (kg, l or piece): the **usual** product at each store (the latest bought there) and the **cheapest** there in the last 6 months. Whether its **brand matters** (a soda: yes; Grana Padano: no) decides whether a brand the receipt doesn't print is worth asking about. One level; not a category. A duplicate kind is **merged** into another, and a merge can be **unmerged** from its log (ADR 0008).
_Avoid_: type, group, generic product.

**Store** (`stores`): a shop, with its branch in the name ("Esselunga Viale Piave"), its chain and its aliases (the names receipts print).

**Chain** (`chains`): the brand a store belongs to ("Emisfero"); its branches print the same receipts. It scopes receipt names, and keeps **chain notes**: how its receipts print things ("repeated items print as separate lines"), for whoever reads the next one.

**Own brand**: a supermarket's own brand (Selex at Emisfero, Consiglia at Cadoro), listed on its **chain** (`chains.own_brands`; one brand may belong to several chains). An own-brand product is compared with the other chains' own brands of its kind, not with other brands (ADR 0007).
_Avoid_: private label, store brand (in code).

**Receipt name** (`receipt_names`): what a text printed on receipts means at a **chain** (or at a store with no chain): a Product, and a **note** for what the receipt doesn't say ("XXL = size 7"). Learnt when lines are saved; matching a line against its chain's receipt names is how Basket recognises it the next time. A receipt name is never repointed silently: a line that contradicts it is a **conflict**, resolved by the user, then an explicit **override**, or added as another meaning.
A text with several meanings at a chain is **ambiguous**: each line must be told apart, and stays without a Product until it is. A **pattern** is a receipt name whose `*` stands for any words, for texts that vary ("PANE T. 0 MANTOVANA *") (ADR 0009).
_Avoid_: alias (for receipt texts), mapping.

**Alias**: for a Store, a name its receipt header prints; for a Product, a search word ("latte", "milk").

**Shopping list** (`shopping_lists`): what to buy, as **items** (`list_items`), each linked to a Product (that one is wanted) or a Kind (any brand will do). Archived when done with.
_Avoid_: list alone in code (ambiguous with arrays).

**Normalised price**: what was paid per kg, per litre or per piece (`shared/unit_prices.ts`), after discounts. Every price comparison uses it.

**Price report**: for a Trip, each line's change since the last purchase of that product at the same store, and the best price seen at another store recently, among what the line **compares with**: the other chains' own brands, the same brand (when the kind's brand matters), any product of the kind, or the product itself (`shared/comparisons.ts`).

**Access token**: a member's secret for an MCP client, shown once when created, revocable. Sent as a bearer token or in the URL (`/mcp/<token>`).

**Guidelines**: Basket's rules for consistent data, served over MCP (`get_guidelines`) to every model that writes to it (`app/mcp/guidelines.ts`).

**MCP**: the Model Context Protocol. Basket is an MCP server; the LLM client (Claude or another) calls its tools.

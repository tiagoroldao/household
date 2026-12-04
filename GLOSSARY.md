# Glossary

The words Basket uses, in code, in the interface and in the MCP tools.

**Household**: the people sharing one Basket. Every **member** sees and edits the same data; an account exists to sign in and to own access tokens.
_Avoid_: user (in the interface), tenant.

**Trip** (`trips`): one visit to a store, with its receipt photos and the lines read from them. It may be linked to a Shopping list, which it ticks off. Its status follows its receipts: `open` (no receipt), `to_parse` (a receipt waits for the LLM), `parsed` (lines saved), `reviewed` (a member confirmed them; set by hand only).
_Avoid_: session (it collides with the HTTP session), visit, shop.

**Receipt** (`receipts`): a photo of a till receipt, attached to a Trip. Status: `to_parse`, `parsed`, or `error` (unreadable, or not a receipt).

**Purchase** (`purchases`): one line of a receipt: what was bought (`rawText`, as printed), how much (`quantity` in pieces, or kg / l for loose goods), the price per unit before discount (`unitPrice`), the discount, and what was paid (`lineTotal`, after discount). Linked to a Product when matched.
_Avoid_: item (that is a Shopping list's), line item.

**Product** (`products`): a catalogue entry: a generic, readable name ("Whole milk"), a brand, a category and a package size, so prices compare per kg, per litre or per piece. It learns **aliases**: the texts receipts print for it.
_Avoid_: article, SKU.

**Store** (`stores`): a shop, with its branch in the name ("Esselunga Viale Piave"), its chain and its aliases (the names receipts print).

**Alias**: a text seen on receipts for a Store or a Product. Matching a receipt line against aliases is how Basket recognises it the next time.

**Shopping list** (`shopping_lists`): what to buy, as **items** (`list_items`) linked to Products where possible. Archived when done with.
_Avoid_: list alone in code (ambiguous with arrays).

**Normalised price**: what was paid per kg, per litre or per piece (`shared/unit_prices.ts`), after discounts. Every price comparison uses it.

**Price report**: for a Trip, each line's change since the last purchase of that product at the same store, and the best price seen at another store recently.

**Access token**: a member's secret for an MCP client, shown once when created, revocable. Sent as a bearer token or in the URL (`/mcp/<token>`).

**MCP**: the Model Context Protocol. Basket is an MCP server; the LLM client (Claude or another) calls its tools.

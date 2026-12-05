# Data guidelines, served over MCP

Status: accepted, 2026-12-04

Basket's data is written by whichever model and session the household happens to use. Rules that live in one chat's context don't reach the next one: a session merged two different nappy sizes into one product because they cost the same, and another session would have had no way to know better.

The rules for consistent data live in Basket and are served to every client:

- **`app/mcp/guidelines.ts`**: products and variants, receipt lines (repeated lines, weights, bags, totals), stores and chains, receipt names, when to ask the user. Served by the `get_guidelines` tool (every client supports tools), the `basket://guidelines` resource, and inside the `process_receipts` prompt.
- **The handshake instructions** (`app/mcp/instructions.ts`) stay short: the workflow, the rules that matter most, and "call get_guidelines before your first change".
- **What to clarify, in order**: money (unreadable prices, totals), identity when it decides the kind (variants, a brand that matters), comparability (weights, sizes, counts); never the brand when it doesn't matter, categories or wording. Asked once, in one message, each with a best guess to confirm. The ranked list is in the handshake instructions too, since not every model calls get_guidelines.
- **What sessions learn is stored, not remembered**: notes on receipt names (what a line means) and on chains (how a chain's receipts print things), returned where the next reader looks (`match_receipt_lines`, `find_store`, `get_receipt_image`).

## Consequences

- A rule added to the guidelines applies to every client on its next call, with no client configuration.
- The guidelines are advice, not enforcement: a model can still ignore them. The server enforces what it can (receipt name conflicts are never overwritten without an explicit override, ADR 0004).
- Keep them short and concrete; each rule should say what goes wrong without it.

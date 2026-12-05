# The LLM reads receipts, over MCP

Status: accepted, 2026-12-04 (from the prototype)

Basket does not read receipts. A member's LLM client (Claude, or any MCP client) does: Basket is an MCP server that serves the photo, suggests matches against known stores and products, saves the parsed lines and computes the price report. The server needs no LLM API key, no OCR engine, and no per-request cost.

The model is told the procedure during the MCP handshake (`app/mcp/instructions.ts`). Tools stay small and composable (find, match, save) rather than one "parse this" call, so the model can ask the member about lines it can't read.

## Consequences

- Receipts wait in `to_parse` until someone asks their assistant to process them; the trip page says so.
- Tall receipts are sent as overlapping slices (`app/services/receipt_images.ts`), because models downscale large images and lose the small print.
- Learning is by aliases: once a receipt text is saved for a product, it matches exactly next time. Fuzzy matching (`shared/matching.ts`) only suggests.
- The MCP endpoint is stateless Streamable HTTP (a server per request, JSON responses): simple to host behind any proxy.

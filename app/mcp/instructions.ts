/**
 * Sent to the MCP client during the handshake: what Basket is, the receipt
 * procedure, and the rules that matter most. The full rules are in
 * app/mcp/guidelines.ts, served by get_guidelines.
 */
export const INSTRUCTIONS = `Basket is a household shopping tracker: shopping lists, shopping trips, receipt photos and price history across stores. Many models and sessions share its data.

Before your first change in a conversation, call get_guidelines and follow it: it says how to name and split products, assign kinds, record weights, use chain notes and receipt names, and when to ask the user.

Receipt workflow:
1. list_pending_receipts -> pick a receipt (or, for a photo shared in the chat: create_trip, then save with its tripId).
2. find_store (create_store with its chain if new; add the receipt's header name as an alias). Read the chain's chainNotes: how its receipts print things.
3. get_receipt_image -> read the store, date, every line, quantities, weights, discounts and the total.
4. match_receipt_lines with the line texts and the storeId. receiptName is what a text means at this chain: use it and follow its note. elsewhere and candidates are hints only. Create a product only when nothing fits, and never give two different texts one product without good reason. Give every new product its kind (list_kinds), so prices compare across brands and stores.
5. Ask the user, in one message, about anything a guess would put into the catalogue: unprinted weights, ambiguous variants.
6. save_parsed_receipt with all lines. The lines must add up to the printed total; report any mismatch.
7. receiptNameConflicts in the result are never resolved silently: ask the user, then fix the line (update_purchase) or override (set_receipt_name with override: true).
8. Report the price report's rises and cheaper stores (bestElsewhere may be another product of the same kind: say so). Record what you learnt for the next session: set_receipt_name notes for lines, update_chain notes for the chain's habits.
If a receipt is unreadable, call mark_receipt with status "error" and explain why.`

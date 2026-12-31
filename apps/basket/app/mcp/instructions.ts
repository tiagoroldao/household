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
4. match_receipt_lines with the line texts and the storeId. receiptName is what a text means at this chain: use it and follow its note. ambiguous means the text can be any of the products listed: you must work out which one this line is (step 5). elsewhere and candidates are hints only. Create a product only when nothing fits, and never give two different texts one product without good reason. Give every new product its kind (list_kinds), so prices compare across brands and stores.
5. For each ambiguous line, compare the meanings' notes and lastPrice with the receipt. If that clearly settles it, use that product and say so in your report; otherwise ask the user, and save the line without a product until they answer. Ask, in the same message, about anything else a guess would put into the catalogue: unprinted weights, unclear variants.
6. save_parsed_receipt with all lines. The lines must add up to the printed total; report any mismatch.
7. receiptNameConflicts in the result are never resolved silently: ask the user, then fix the line (update_purchase), replace the meaning (set_receipt_name with override: true) or, if the text can mean both, add it (alsoMeans: true, with a note on each telling them apart). For a conflict on a pattern, pass knownAs's text and pattern. ambiguousLines are still waiting for a product: link them with update_purchase when the user answers.
8. Report the price report's rises and cheaper stores (bestElsewhere.compared says what it was compared with: another chain's own brand, the same brand, or any product of the kind: say so). Record what you learnt for the next session: set_receipt_name notes for lines, update_chain notes for the chain's habits. If a line's text includes something that changes each time (a weight or price), record it as a pattern: set_receipt_name with pattern: true and * where it varies.
If a receipt is unreadable, call mark_receipt with status "error" and explain why.

What to clarify with the user, most important first (details in get_guidelines):
1. Money: prices or quantities you can't read, lines that don't add up to the total.
2. What a line is, when it decides its kind: ambiguous lines, variants (sizes, flavours), texts that could be different products, and the brand only for kinds whose brandMatters is true (null: ask once whether the brand matters, and set it).
3. What makes it comparable: weights of loose goods, package sizes and counts.
4. Never ask about: the brand when brandMatters is false, categories, wording of names. Leave unknowns empty; never guess.
Ask once, in one short numbered message, each question with your best guess so the user can just confirm. Save what is certain without waiting. Record every answer where the next session will find it (receipt name note, kind's brandMatters, chain notes), so no question is asked twice.`

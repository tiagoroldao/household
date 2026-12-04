/**
 * Sent to the MCP client during the handshake: what Basket is, and the
 * procedure for reading a receipt.
 */
export const INSTRUCTIONS = `Basket is a household shopping tracker: shopping lists, shopping trips, receipt photos and price history across stores.

Typical receipt workflow:
1. list_pending_receipts -> pick a receipt.
2. get_receipt_image -> read the store name/address, date, every line item, quantities, weights, discounts and the total.
3. find_store (create_store if new; add the receipt's header name as an alias).
4. match_receipt_lines with the raw line texts -> reuse knownMatch / good candidates; only create new products when nothing fits.
   Products are generic + brand + package size (e.g. "Whole milk", brand "Granarolo", 1 l) so prices can be compared per kg / per litre.
5. save_parsed_receipt with all lines. Discount lines printed below an item are folded into that item (discount field, lineTotal = net paid).
   Check that the sum of lineTotal matches the receipt total; mention any mismatch.
6. The response contains a price report: tell the user about price rises and items that were cheaper elsewhere.
If a receipt is unreadable, call mark_receipt with status "error" and explain why.`

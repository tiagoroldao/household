import { CATEGORIES } from '#shared/statuses'

/**
 * How to keep Basket's data consistent, for every model and session that
 * uses it: served by the get_guidelines tool, the hh://basket/guidelines
 * resource and the process_receipts prompt, and pointed to by the
 * handshake instructions (app/mcp/instructions.ts). Each rule is here
 * because getting it wrong spoils price comparisons for later sessions.
 */
export const GUIDELINES = `# Basket guidelines

Many models and sessions write to the same Basket. Follow these rules so the data stays consistent, and prefer asking the user to guessing whenever a guess would end up in the catalogue.

## Products

- One product is one thing whose price is worth comparing over time and across stores: generic name + brand + package size ("Whole milk", Granarolo, 1 l).
- Variants are separate products: sizes (nappies size 5 vs size 7), flavours, fat content, organic or not, pack counts. Put the variant in the name: "Baby Dry nappies, size 5".
- Never give two different receipt texts the same product only because they look alike or cost the same. Two texts on one receipt usually mean two different things. If they could be variants and nothing tells them apart, ask the user.
- Before creating a product, search_products for it: reuse it if it is the same thing, including at another chain (a chain's text for it becomes a receipt name).
- Name products in the language the existing catalogue uses (check search_products); keep names generic, the brand in "brand".
- Categories: ${CATEGORIES.join(', ')}.
- Package size: only what the receipt prints or the user confirms. Leave it empty rather than guess.

## Brands

- Receipts abbreviate brands or leave them out. Record a brand only when the receipt text clearly shows it ("SCOTTI", "PAMP" for Pampers) or the user says it; never infer one from the price or the store.
- How much a brand matters depends on the kind (brandMatters on list_kinds, and kindBrandMatters on match_receipt_lines candidates):
  - true (a soda, a hazelnut spread the household is loyal to): the brand is part of what it is. Find it out: from the receipt text, the receipt name, or by asking.
  - false (Grana Padano, carrots): any brand will do. Leave the brand empty if it isn't printed; don't ask.
  - null (not decided): ask the user once, "Does the brand matter for <kind>?", and set it with update_kind.
- Own brands: a supermarket's own brand (Selex at Emisfero, Consiglia at Cadoro) is listed in its chain's ownBrands (find_store, list_chains). Record the own brand as the product's brand, by its name ("Selex"), not the chain's. A chain's unbranded lines are often its own brand: once the user confirms one, add it with update_chain (ownBrands), keeping the ones already there.
- Own-brand products compare with the other chains' own brands of the same kind (Selex yogurt with Consiglia yogurt), even when the kind's brand matters; other brands, when the brand matters, with the same brand elsewhere; and when it doesn't, with any product of the kind (trip_price_report's bestElsewhere.compared says which).

## Kinds

- A kind is what the household shops for ("Basmati rice", "Whole milk"): the products it would swap for one another. Prices are compared across stores by kind, so every product should have one.
- Before creating a product, list_kinds and reuse the kind that fits; create_kind only when none does. If you can't tell whether two products are interchangeable for the household (Basmati vs long-grain rice), ask.
- A kind is narrower than a category (Pantry) and broader than a product (Scotti Basmati 1 kg). Variants the household wouldn't swap (nappy size 5 and size 7) are different kinds.
- A kind's basis is what its prices compare per: kg, l or pcs (eggs, nappies). Its products need a package size or a weight on that basis, or they can't be compared: get_kind_prices lists those as not comparable.
- On shopping lists, link an item to a kind when any brand will do, to a product when the household wants that one.
- Two kinds for the same thing (often from two sessions): ask the user which to keep, then merge_kinds. A merge can be undone with unmerge_kind.

## Receipt lines

- rawText is the line exactly as printed. lineTotal is what was paid, after discounts; a discount printed under an item is folded into it (discount field), not saved as a line.
- The same text printed on several lines at the same price is usually the same item bought several times: save one line, quantity = the count, lineTotal = the sum. Keep the lines apart when the text is ambiguous (unless you know they are the same product) or when their unit prices differ without a discount to explain it: they may be different products. Different texts are never combined.
- Loose and counter goods (meat, cheese, fruit) are compared per kg: unit "kg" with the weight as quantity. If the receipt doesn't print the weight, ask the user; if they don't know, save it as 1 piece, and never invent a weight.
- Keep lines with no product value (bags, deposits) so the lines add up to the total, as a "Shopping bag" or similar Household product.
- The lines must add up to the printed total. If they don't, say so rather than adjusting a line to fit.

## Stores and chains

- A store is a branch ("Emisfero Vittorio Veneto"); its chain ("Emisfero") groups branches that print the same receipts. Always give the chain when creating a store.
- Chain notes (chainNotes in find_store and get_receipt_image) say how that chain's receipts print things: read them before reading a receipt. When you learn something that will help the next reader, add it with update_chain. Examples: "Repeated items print as separate lines, never 'x2'", "Weights of counter goods are not printed", "Discounts print as 'SCONTO' under the item".
- Update notes by rewriting the whole text: read the current notes, keep what is still true.

## Receipt names

- A receipt name is what a text printed at a chain means: a product, and a note for what the receipt doesn't print. match_receipt_lines returns it as receiptName: trust it, and follow its note.
- Some texts can mean several products (the same text for nappies in size 5 and size 7). match_receipt_lines then returns no receiptName, and lists the products under ambiguous. Never take one because it is first or was bought last. Decide which one this line is:
  1. Compare what the receipt prints (size, weight, unit price) with each meaning's note and lastPrice. If exactly one fits clearly, use it, and say in your report how you decided. A price alone settles it only when the meanings' prices are far apart.
  2. Otherwise ask the user, naming the options: "MUT.BABY DRY 14.90: size 5 or size 7?".
  3. Until they answer, save the line without a product (no productId, no newProduct). It comes back in ambiguousLines; link it with update_purchase.
- When you learn that a known text can also mean another product, add it with set_receipt_name and alsoMeans: true, and give every meaning a note that tells it apart on the next receipt ("size 7, about 18 EUR"). If a text is too vague to be listed (a price band covering any bread), say so in its note.
- A text that changes from receipt to receipt (a weight or price printed in the line) needs a pattern: set_receipt_name with pattern: true and * where it varies, e.g. "PANE T. 0 MANTOVANA *". * stands for any whole words, or none. Keep every word that identifies the product, and never use * to hide a size or variant. A pattern replaces the exact texts of that product it covers.
- When the user explains a line ("XXL is size 7"), record it with set_receipt_name and a note, so no later session has to ask again.
- A conflict (a text that already means another product at this chain) is never resolved silently: show the user both, ask which is right, or whether it can be both; then fix the line, override, or add the meaning with alsoMeans. If knownAs is a pattern, pass its text with pattern: true.

## What to clarify with the user

Questions cost the user time; wrong data costs every later comparison. Ask what changes the data, in this order, and nothing else:

1. Money: prices or quantities you can't read, and lines that don't add up to the printed total.
2. Identity, when it decides the kind: which product an ambiguous line is, which variant a line is (size 5 or 7, light or full-fat), whether two texts are the same product, the brand when the kind's brand matters, and whether the brand matters when that isn't decided yet.
3. Comparability: weights of loose and counter goods, package sizes, counts in multipacks (nappies, kitchen roll).
4. Not worth asking: the brand when it doesn't matter, categories, how a product is named. Leave unknown fields empty; never guess to avoid a question.

How to ask:

- Once, in one short numbered message, not line by line. If there are many questions, ask the most important first and say what you left open.
- With your best guess for each ("1. NUTELLA 450 — Nutella, 450 g?"), so the user can answer "yes" or correct only what's wrong.
- Save what is certain straight away; fill in the answers when they come (update_purchase, update_product). Don't hold a receipt back for a low-priority question.
- Record every answer where the next session will find it: a line's meaning in a receipt name note, a kind's brandMatters, a chain's habits in its notes. The same question should never be asked twice.

Then report what you saved: lines, total, new products, anything left open, and the price report's rises and cheaper stores.
`

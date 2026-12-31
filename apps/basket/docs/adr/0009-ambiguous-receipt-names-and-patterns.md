# Receipt names with several meanings, and patterns

Status: accepted, 2026-12-31. Extends ADR 0004.

ADR 0004 gave each text one product per chain. Two things on real receipts don't fit:

- **One text, several products.** A till can print the same text for nappies in size 5 and size 7, or for every bread in a price band. The first reading became the answer for good, and a different one could only be a conflict: overriding it lost the first meaning, and "fixing" the line recorded the wrong product.
- **One product, many texts.** Cadoro prints the weight in the line (`PANE T. 0 MANTOVANA 0.213kg NETTO x EUR 3.99/kg`), so the text is new each time and never recognised.

Decisions:

- **A text may have several receipt names at a chain**, one per product, each with its note on how to tell it apart. The text is then **ambiguous**.
- **`match_receipt_lines` gives no `receiptName` for an ambiguous text.** It lists the meanings under `ambiguous`, each with its note and the last price paid at the chain, so a reader can't take one for the answer. The LLM decides from the receipt, the notes and the price, and asks when they don't settle it.
- **Undecided lines are saved without a product**, and come back as `ambiguousLines` with their purchase id, to be linked once the user answers. A gap is better than a wrong price history.
- **Ambiguity is never recorded silently.** A new product for a known text is still a conflict; the user says whether it replaces the meaning (`override`) or is another one (`alsoMeans`). A line linked to any known meaning is not a conflict.
- **A receipt name can be a pattern**, where `*` stands for any number of whole words, none included: `PANE T. * MANTOVANA *`. Starts-with is a pattern ending in `*`; wildcards elsewhere also cover text that varies in the middle (`T. 0` read as `T. O`). Whole words, because `CAROTE*` shouldn't match "carotene".
- **Patterns are only recorded on purpose** (`set_receipt_name` with `pattern: true`). Text learnt from a line is literal, even if the till prints an asterisk.
- **The most specific name wins**: the exact text, then the pattern with the most literal text. Lines a pattern covers are not learnt one by one.
- **A new pattern replaces the exact names it covers** for the same product, unless they have a note; otherwise they would win over the pattern and hide a second meaning added to it.

Rejected: stripping weights and prices from every text automatically. Each chain prints them its own way, and sizes ("GR.250") tell products apart.

## Consequences

- Patterns and exact names of different products can coexist, as a rule and its exceptions.
- Undoing the migration keeps only the latest meaning of each ambiguous text.

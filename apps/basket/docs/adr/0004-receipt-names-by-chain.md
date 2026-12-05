# Receipt names, by chain, never repointed silently

Status: accepted, 2026-12-04

Receipt lines were recognised through a product's **aliases**: one global list of texts, plus a guess from past purchases with the same text. That can't say what the receipt doesn't print. At Emisfero, `MUT.B.DRY XXL PAMP` and `MUT.BABY DRY PAMPERS` are Pampers Baby Dry in size 7 and size 5; only the household knows, and the next receipt should be read with that knowledge.

A **receipt name** (`receipt_names`) records what a text means **at a chain**: a product, and a **note** for the LLM ("XXL = size 7; size not printed").

- **Scoped by chain**, because a chain's tills print the same texts in every branch; a store with no chain is its own scope. Chains are records (`chains`), so a chain can be renamed without losing its receipt names, and keeps **notes** on how its receipts print things. Stores still name their chain as text in the API; the name is matched to an existing chain, spaces and case ignored.
- **Learnt on save**: each saved line's text becomes a receipt name at the trip's chain. `set_receipt_name` records one by hand, with a note, when the user explains a line.
- **`match_receipt_lines` answers with the chain's receipt name**, note included; the same text at other chains and fuzzy candidates are hints only.
- **Conflicts are explicit.** A line, or a re-link, that gives a known text another product is saved as given, but the receipt name stays and the result lists the conflict. Only an explicit override (`overrideReceiptName`, `set_receipt_name` with `override`) repoints it, after the LLM has asked the user. The server instructions say so.
- **Aliases** on products become search words; they no longer decide matches.

Migrating `stores.chain` to `chains` must not rebuild `stores` (SQLite's way to add or drop a foreign key column): with foreign keys on, the rebuild nulls every trip's store. The migration adds and drops columns with plain `ALTER TABLE`, outside a transaction.

## Consequences

- Size and variant differences the receipt hides become separate products, linked by receipt names with notes.
- Re-reading the same receipt is idempotent for receipt names; a contradictory reading is flagged instead of overwriting what the user said.
- The migration fills `receipt_names` from the purchases saved before, latest first wins.

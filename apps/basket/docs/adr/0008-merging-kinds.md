# Merging kinds, with a log to undo it

Status: accepted, 2026-12-08

Several models and sessions create kinds, and `list_kinds` before `create_kind` doesn't stop every duplicate: a receipt run left two "Brioche / Brioches". Products can already be merged (`merge_products`); kinds need the same, and since a merge is a judgement call ("are these the same thing for us?"), it should be possible to take it back.

Decisions:

- **A merge moves and deletes**, like a product merge: the duplicate's products and list items move to the kept kind, and the duplicate is deleted. Purchases and prices belong to products, so nothing about them changes.
- **Settings combine**: the same basis is required (a per-kg and a per-piece kind can't merge: change one's basis first); the kept kind's brand rule wins, and takes the duplicate's when it has none; notes are joined, the kept kind's first.
- **Each merge is logged** (`kind_merges`): the duplicate as it was (name, basis, brand rule, notes), the ids of the products and list items that moved, and the kept kind's brand rule and notes before and after. The log goes with the kept kind when it is deleted.
- **Unmerging recreates the kind from the log**, with a new id, and moves back the products and list items that are still in the kept kind; anything moved elsewhere since stays there. The kept kind's brand rule and notes go back to what they were only if they are still what the merge made them. The log entry is then removed.
- **Not a soft merge.** Keeping the duplicate as a row pointing at the kept kind would make every price query, list estimate and lookup follow the pointer, for the same result.
- Members merge and unmerge on the kind's page; models with `merge_kinds`, `list_kind_merges` and `unmerge_kind`, after asking (guidelines).

## Consequences

- A kind brought back has a new id: links to the old one (`hh://basket/kind/<id>`) don't follow it.
- Merges of merges are logged separately; undoing an earlier one doesn't undo a later one.

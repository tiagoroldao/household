# Facets, facts and threads: the journal as the household's record

Status: accepted (experimental), 2026-12-06

The journal started as a diary: one member's words about one day. It is also where life events go that have no app of their own yet: a child's fever and the medicine given, a first tooth, a school meeting. Those need to be found again by an LLM ("when did Ana last have ibuprofen?") and, once an app made for them exists (a health app), moved there. Prose alone serves neither: every question means rereading every body, and a migration means parsing years of text in one go.

## Decision

- **One facet per entry, from a fixed list** (`FACETS` in `shared/entries.ts`: health, milestones, school, home, travel, work, money, social, other). A facet is the part of life an entry is about, and a candidate future app, so "everything about health" is one query. Tags stay free for the rest. The list is code: a new facet is a change there. `write_entry` asks for the facet, so the model always chooses.
- **Facts next to the words.** A fact (`facts` table) is typed data an entry records: a temperature, a dose, a symptom, a diagnosis, an appointment, a vaccine, a measurement, a milestone. Its type comes from a registry in code (`FACT_TYPES` in `shared/facts.ts`) that says its facet, its fields and whether it is about a person; facts are checked against it on write. The body stays the member's words; facts are the structure in them. A fact about a person names them, or is about the entry's one person.
- **Threads for episodes.** A thread (`threads` table) groups entries about one episode (an illness, a move), from whoever writes them: anyone who may see a thread adds entries to it, closes or reopens it. Each entry keeps its author and visibility; only who opened a thread changes its visibility, marks it extracted or deletes it (its entries stay).
- **Times.** Entries and facts take an optional `at` (HH:MM, the member's time); threads a start and end day.
- **An adults visibility.** Between private and household: members whose hub person isn't a child. A child's health is for the parents, not every member. Whether the reader is an adult comes from the hub's people (`isChild`); if the hub can't be reached, they are treated as not one.
- **Extraction is allowed, when the member asks.** The journal tells models never to copy entries elsewhere. Moving records into an app made for them is the one exception: `export_entries` gives entries (full, with facts and threads), the model writes them into the other app, then `mark_extracted` records the new record's `hh://` link on each entry and thread. Entries are not deleted: they keep the words and point at where the data now lives. Export runs as the member, so it covers what they may see.

## Consequences

- Facts are as good as what the model records: the guidelines ask for a fact for each value the member gives, and never invented values. The entry form edits them too, from the registry's fields.
- Facts that took the entry's day or its one person follow it when the entry changes (`followEntry` in `shared/facts.ts`), over MCP and in the form: a fact on the old day moves to the new one, and when an entry about one person becomes about another one person, facts about the first move to the second. A fact given another day, or about someone else, stays. The journal doesn't store whether a value was a default, so a fact deliberately given the entry's own day moves too.
- A new fact type or facet is a code change, deliberately: the vocabulary stays small and the same for every client. Old facts of a removed type would still show (their type name), but no longer validate on update.
- Lists over MCP return summaries (an excerpt instead of the body) by default: years of entries stay affordable to read.
- Search still uses `LIKE` (now over facts too). SQLite FTS5 was left out: the test runner empties tables by deleting from each, which would corrupt FTS5's internal tables (follow-ups).
- `facts` references `entries`, so `entries` must never be rebuilt by a migration; columns are added with `ALTER TABLE`. `entries.thread_id` has no foreign key, so `down` can drop it; the service detaches entries when a thread is deleted.
- When a health app exists, it should be `sensitivity: private` too; the guidelines ask the model to check before moving health records into one that isn't.

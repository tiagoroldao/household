# Follow-ups

Deferred work on the journal. Platform-wide items: [`docs/follow-ups.md`](../../../docs/follow-ups.md).

- **Facts on the pages.** Facts are shown on an entry's page and in lists, but written only over MCP. The entry form could edit them, from the registry's fields.
- **Full-text search.** `search_entries` uses `LIKE`. FTS5 needs the tests to stop truncating its shadow tables (exclude them from `testUtils.db().truncate()`, or a contentless table rebuilt after truncation).
- **Attachments.** A photo of a prescription or a rash. Basket stores receipt photos; the same approach would fit.
- **Editing threads on the pages.** The thread page opens, closes, reopens and deletes; renaming, people and notes are MCP only.
- **Extraction as a standard.** Moving records between apps (export, write, mark with the new link) is the journal's protocol for now. If other apps need it, it belongs in the household app standard.

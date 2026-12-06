# Glossary

The journal's words. Use them in code, UI and commits. Household words (hub, app, person, member, client, link) are in [the household app standard](../../docs/standards/household-app.md).

- **Entry**: what a member writes about a day, in their own words: an optional title, a body (plain text or markdown), its facet, the people it is about, tags, links, facts, and optionally a time and a thread. Its link is `hh://journal/entry/<id>`. Not a "post" or a "note".
- **Facet**: the part of life an entry or a thread is about, one from a fixed list (health, milestones, school, home, travel, work, money, social, other). Each could one day be an app of its own. Not a "category" (tags are the free grouping).
- **Fact**: typed data an entry records next to its words: a temperature, a medicine and its dose, a symptom, a milestone. Its **fact type** (`health.temperature`, `milestone`…) comes from the registry in `shared/facts.ts`, which gives its fields. A fact may be about a person and have a day and a time.
- **Thread**: the entries about one episode (an illness, a move, a trip), from whoever writes them. **Open** while it goes on, **closed** when over, with a start and end day. Its link is `hh://journal/thread/<id>`. Not an "episode" in the UI (a health app may call it that).
- **Extracted**: an entry or thread whose data was moved to an app made for it; it keeps its words and points at the new record's link.
- **Author**: the member who wrote an entry (their hub person id). Always the member acting, whether on the app's pages or through their LLM client; only the author changes or deletes an entry.
- **Day**: the day an entry is about, `YYYY-MM-DD`, in the member's own time zone. Defaults to today. Not the moment it was written (`createdAt`).
- **Time** (`at`): when on its day an entry or fact happened, `HH:MM`, the member's own; only when it matters (a dose, a reading).
- **Visibility**: who may see an entry or a thread. **Private** (the default): its author only, everywhere: pages, MCP tools, link summaries. **Adults**: members whose hub person isn't a child. **Household**: every member. An entry someone may not see is reported as missing.
- **People** (of an entry or thread): the hub person ids of the people it is about, children included. They don't make it visible to those people; visibility does.
- **Tag**: a short lowercase word grouping entries (`holiday`, `school`), written without `#`.
- **Links** (of an entry): `hh://` links to records in other apps: those written in the body, plus any added explicitly. The journal stores the link, never a copy of the record.
- **Access log**: the journal's record of every MCP call: who (account and person), through which client, which tool, read or write, when, and the arguments with titles, bodies and notes left out and facts reduced to their types. Link reads by programs are logged as `read_link`. Each member sees the calls made for them.
- **Call**: one row of the access log.

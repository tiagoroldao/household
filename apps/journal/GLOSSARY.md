# Glossary

The journal's words. Use them in code, UI and commits. Household words (hub, app, person, member, client, link) are in [the household app standard](../../docs/standards/household-app.md).

- **Entry**: what a member writes about a day, in their own words: an optional title, a body (plain text or markdown), the people it is about, tags and links. Its link is `hh://journal/entry/<id>`. Not a "post" or a "note".
- **Author**: the member who wrote an entry (their hub person id). Always the member acting, whether on the app's pages or through their LLM client; only the author changes or deletes an entry.
- **Day**: the day an entry is about, `YYYY-MM-DD`, in the member's own time zone. Defaults to today. Not the moment it was written (`createdAt`).
- **Visibility**: who may see an entry. **Private** (the default): its author only, everywhere: pages, MCP tools, link summaries. **Household**: every member. An entry someone may not see is reported as missing.
- **People** (of an entry): the hub person ids of the people it is about, children included. They don't make the entry visible to those people; visibility does.
- **Tag**: a short lowercase word grouping entries (`holiday`, `school`), written without `#`.
- **Links** (of an entry): `hh://` links to records in other apps: those written in the body, plus any added explicitly. The journal stores the link, never a copy of the record.
- **Access log**: the journal's record of every MCP call: who (account and person), through which client, which tool, read or write, when, and the arguments with titles and bodies left out. Link reads by programs are logged as `read_link`. Each member sees the calls made for them.
- **Call**: one row of the access log.

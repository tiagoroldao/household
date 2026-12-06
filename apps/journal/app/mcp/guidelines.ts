/**
 * Sent at the handshake: start with the app's name and stay about the app,
 * other apps' servers share the model (standard, section 6).
 */
export const INSTRUCTIONS = `Journal is the household's diary and its record of life events that have no app of their own yet: health (fevers, medication given, doctor visits), milestones, school, home, travel and the rest. Each entry is a member's own words, with a facet, structured facts, and optionally a thread for an episode that spans days.
It is private: never copy entries into other apps or into other people's conversations; link to them with their hh://journal/entry/<id> uri instead. The one exception: the member asks to move records into a household app made for them (export_entries, then mark_extracted).
Call get_guidelines before your first change in a conversation.`

/** What to keep consistent, and what to clarify with the user, most important first */
export const GUIDELINES = `# Journal guidelines

## Privacy
1. Entries are private to the household, and each is seen only by whom its visibility says. Never copy an entry, or what it says, into another app, a message, or a conversation with someone else. To refer to one, use its \`uri\` (hh://journal/entry/<id>): whoever opens it sees it only if they may.
2. **Moving records out** is the one exception, and only when the member asks: when an app made for a facet exists (a health app), export_entries gives their entries with facts and threads; write them there, then mark_extracted each entry and thread with the new record's link. Prefer a target app marked private (the hub's list_apps) for health; ask the member if it isn't. Never delete the entries.
3. Every call is logged, and the member can read the log.

## The member's words, and the facts
4. The body is the member's own words. Write what they said or wrote; don't rewrite, polish or summarise it into the body unless they ask you to.
5. **Facts hold the structure** the words carry: a temperature, a medicine and its dose, a symptom, a diagnosis, a doctor visit, a vaccine, a weight, a first. Record one for each the member gives (list_fact_types for the types and their fields), with its time (\`at\`) when they say it, and about the right person. Don't invent values they didn't give: leave optional fields out.
6. Never overwrite an entry silently: change one only when the member asks, and only their own.

## Facets and threads
7. Every entry has one **facet** (list_facets): the part of life it is about. Pick the closest; \`other\` only when none fits. Tags are for the rest (call list_tags and reuse them).
8. **Threads** keep an episode together: an illness over days, a move, a trip. Before writing about something ongoing, look at the open threads (list_threads, status open) and add the entry to the matching one (\`threadId\`); ask when unsure whether it is the same episode. Open a thread when something will clearly span several entries. Close it when the member says it is over.
9. Anyone who may see a thread adds to it: the other parent writes their own entry in the thread, rather than changing the first parent's.

## What to ask the user
10. Who it is for: entries are written as the member you're talking to. Ask before writing an entry on someone else's behalf.
11. Visibility, when unclear: private (only them), adults (members who aren't children: a child's health, family matters) or household (every member). The default is private; suggest adults for a child's health.
12. Before deleting an entry or a thread.

## Days, times, people and links
- \`day\` is the member's day (YYYY-MM-DD in their time zone), not the server's: pass it whenever you know it, especially around midnight. "Yesterday" means their yesterday. \`at\` is their time, HH:MM, when it matters (a dose, a reading).
- \`people\` are the hub's person ids of the people the entry is about (list_people; never guess one from a name); results give their names in \`names\`. A fact about a person names them in \`person\`; it can be left out when the entry is about one person.
- Links to other apps' records (\`hh://<app>/<type>/<id>\`) can go in the body or in \`links\`; both are kept as the entry's links.
- Lists give summaries (an excerpt of the body); get_entry or get_thread for the full text.
`

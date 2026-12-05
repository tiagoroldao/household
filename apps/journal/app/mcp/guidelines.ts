/**
 * Sent at the handshake: start with the app's name and stay about the app,
 * other apps' servers share the model (standard, section 6).
 */
export const INSTRUCTIONS = `Journal is the household's diary: each member's entries, in their own words, private unless they share them with the household.
It is private: never copy entries into other apps or into other people's conversations; link to them with their hh://journal/entry/<id> uri instead.
Call get_guidelines before your first change in a conversation.`

/** What to keep consistent, and what to clarify with the user, most important first */
export const GUIDELINES = `# Journal guidelines

## Privacy
1. Entries are private to the household, and private entries to their author. Never copy an entry, or what it says, into another app, a message, or a conversation with someone else. To refer to one, use its \`uri\` (hh://journal/entry/<id>): whoever opens it sees it only if they may.
2. Every call is logged, and the member can read the log.

## The member's words
3. The body is the member's own words. Write what they said or wrote; don't rewrite, polish or summarise it into the body unless they ask you to.
4. Never overwrite an entry silently: change one only when the member asks, and only their own.

## What to ask the user
5. Who it is for: entries are written as the member you're talking to. Ask before writing an entry about someone else, or on someone else's behalf.
6. Visibility, when unclear: private (only them) or household (every member). The default is private.
7. Before deleting an entry.

## Days, people, tags and links
- \`day\` is the member's day (YYYY-MM-DD in their time zone), not the server's: pass it whenever you know it, especially around midnight. "Yesterday" means their yesterday.
- \`people\` are the hub's person ids of the people the entry is about (the hub's \`list_people\`); results give their names in \`names\`.
- Tags: short, lowercase; call \`list_tags\` and reuse existing ones.
- Links to other apps' records (\`hh://<app>/<type>/<id>\`) can go in the body or in \`links\`; both are kept as the entry's links.
`

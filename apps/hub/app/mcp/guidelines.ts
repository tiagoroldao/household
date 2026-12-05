/**
 * Sent at the handshake: about the hub only, other apps' servers share the
 * model (docs/standards/household-app.md, section 6).
 */
export const INSTRUCTIONS = `Household is the directory of this household's apps and people.
Use list_apps to learn which apps exist and what each is for, list_people for who is in the household (ids that apps use), and resolve_link to read what an hh:// link points at.
Call get_guidelines before writing to several apps in one conversation.`

/** How to work across the household's apps, most important first */
export const GUIDELINES = `# Household guidelines

Several apps share this household, each with its own MCP server and its own data. These rules keep them consistent.

## What to ask the user
1. Before putting anything from a **private** app (a diary, health) into another app or into a reply meant for someone else. Private apps are marked \`sensitivity: private\` in list_apps.
2. Which person something is about, when the conversation doesn't make it clear: apps store person ids (list_people), never names you guess.

## Link, don't copy
- A record in one app that relates to a record in another stores its **link** (\`hh://<app>/<type>/<id>\`), never a copy of its content. Every record a tool returns carries its \`uri\`.
- To read what a link points at, use resolve_link; to show it to the user, give its \`url\`.
- Data lives in one app: if the user wants to change something, change it in the app that owns it.

## People
- People are the hub's: use their ids from list_people in every app. Children are people without an account.

## Apps
- Each app has its own guidelines (its get_guidelines tool): read them before your first change in that app.
`

/**
 * Sent at the handshake: start with the app's name and stay about the app,
 * other apps' servers share the model (standard, section 6).
 */
export const INSTRUCTIONS = `Starter keeps the household's list of items.
Call get_guidelines before your first change in a conversation.`

/** What to keep consistent, and what to clarify with the user, most important first */
export const GUIDELINES = `# Starter guidelines

## What to ask the user
1. Before deleting anything.

## Items
- One item per thing; titles short, in the user's words.
`

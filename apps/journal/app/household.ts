import { defineHouseholdApp, linkFor } from '@household/kit'
import env from '#start/env'
import { summarizeEntry } from '#services/entries'
import { summarizeThread } from '#services/threads'
import { recordCall, recordLinkRead } from '#services/access_log'
import { registerTools } from '#mcp/tools'
import { GUIDELINES, INSTRUCTIONS } from '#mcp/guidelines'

/**
 * This app in the household (docs/standards/household-app.md): what its
 * manifest says, which of its records others may link to, and its MCP
 * server. Routes come from householdRoutes() in start/routes.ts.
 *
 * A private app: every MCP call is logged (onToolCall), link reads by
 * programs too, and entries and threads are seen only by whom their
 * visibility says (app/services/visibility.ts).
 */
export const household = defineHouseholdApp({
  name: 'Journal',
  description:
    "The household's diary and its record of life events with no app of their own (health, milestones, school…): each member's entries in their own words, with structured facts, grouped in threads, private unless shared.",
  version: '0.2.0',
  sensitivity: 'private',
  scopes: {
    read: 'Read your journal entries and threads, and those shared with you',
    write: 'Write, change and delete your journal entries, and keep threads',
  },
  links: {
    entry: {
      name: 'Entry',
      web: '/entries/{id}',
      summarize: async (id, actor) => {
        await recordLinkRead(actor, linkFor(env.get('HOUSEHOLD_APP_ID'), 'entry', id))
        return summarizeEntry(id, actor)
      },
    },
    thread: {
      name: 'Thread',
      web: '/threads/{id}',
      summarize: async (id, actor) => {
        await recordLinkRead(actor, linkFor(env.get('HOUSEHOLD_APP_ID'), 'thread', id))
        return summarizeThread(id, actor)
      },
    },
  },
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary:
      "privacy (link, never copy, except moving records into an app made for them), keeping the member's words, facets, facts and threads, and when to ask about visibility or whom an entry is for.",
    register: registerTools,
    onToolCall: recordCall,
  },
})

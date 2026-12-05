import { defineHouseholdApp, linkFor } from '@household/kit'
import env from '#start/env'
import { summarizeEntry } from '#services/entries'
import { recordCall, recordLinkRead } from '#services/access_log'
import { registerTools } from '#mcp/tools'
import { GUIDELINES, INSTRUCTIONS } from '#mcp/guidelines'

/**
 * This app in the household (docs/standards/household-app.md): what its
 * manifest says, which of its records others may link to, and its MCP
 * server. Routes come from householdRoutes() in start/routes.ts.
 *
 * A private app: every MCP call is logged (onToolCall), link reads by
 * programs too, and private entries stay their author's (app/services/entries.ts).
 */
export const household = defineHouseholdApp({
  name: 'Journal',
  description:
    "The household's diary: each member's entries, in their own words, private unless shared with the household.",
  version: '0.1.0',
  sensitivity: 'private',
  scopes: {
    read: 'Read your journal entries, and those shared with the household',
    write: 'Write, change and delete your journal entries',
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
  },
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary:
      "privacy (link, never copy), keeping the member's words, and when to ask about visibility or whom an entry is for.",
    register: registerTools,
    onToolCall: recordCall,
  },
})

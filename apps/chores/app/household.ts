import { defineHouseholdApp } from '@household/kit'
import { summarizeChore } from '#services/chores'
import { registerTools } from '#mcp/tools'
import { GUIDELINES, INSTRUCTIONS } from '#mcp/guidelines'

/**
 * This app in the household (docs/standards/household-app.md): what its
 * manifest says, which of its records others may link to, and its MCP
 * server. Routes come from householdRoutes() in start/routes.ts.
 */
export const household = defineHouseholdApp({
  name: 'Chores',
  description: "The household's chores: who does what, when it's due, and what's been done.",
  version: '0.1.0',
  sensitivity: 'normal',
  scopes: {
    read: "See chores, who they're assigned to, and who did what",
    write: 'Add and change chores, and mark them done or skipped',
  },
  links: {
    chore: { name: 'Chore', web: '/chores/{id}', summarize: summarizeChore },
  },
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary:
      'who did it, which chore, turning schedule wording into a rule (regular or counted from when last done), notice days, asking before creating categories, and never inventing people.',
    register: registerTools,
  },
})

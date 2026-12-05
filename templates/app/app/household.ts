import { defineHouseholdApp } from '@household/kit'
import { summarizeItem } from '#services/items'
import { registerTools } from '#mcp/tools'
import { GUIDELINES, INSTRUCTIONS } from '#mcp/guidelines'

/**
 * This app in the household (docs/standards/household-app.md): what its
 * manifest says, which of its records others may link to, and its MCP
 * server. Routes come from householdRoutes() in start/routes.ts.
 */
export const household = defineHouseholdApp({
  name: 'Starter',
  description: 'The template for a household app: a list of items.',
  version: '0.1.0',
  sensitivity: 'normal',
  scopes: { read: 'See items', write: 'Add and delete items' },
  links: {
    item: { name: 'Item', web: '/items/{id}', summarize: summarizeItem },
  },
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary: 'how to name items and when to ask the user.',
    register: registerTools,
  },
})

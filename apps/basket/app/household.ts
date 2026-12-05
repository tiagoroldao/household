import { defineHouseholdApp } from '@household/kit'
import { INSTRUCTIONS } from '#mcp/instructions'
import { GUIDELINES } from '#mcp/guidelines'
import { registerMcp } from '#mcp/server'
import { summarizeKind, summarizeList, summarizeProduct, summarizeTrip } from '#services/links'

/**
 * Basket in the household (docs/standards/household-app.md): its manifest,
 * the records other apps may link to, and its MCP server. Routes come from
 * householdRoutes() in start/routes.ts.
 */
export const household = defineHouseholdApp({
  name: 'Basket',
  description: 'Shopping lists, trips and receipts, and prices across stores.',
  version: '0.3.0',
  sensitivity: 'normal',
  scopes: {
    read: 'See trips, products, prices and lists',
    write: 'Record receipts, edit the catalogue and lists',
  },
  links: {
    trip: { name: 'Trip', web: '/trips/{id}', summarize: summarizeTrip },
    product: { name: 'Product', web: '/products/{id}', summarize: summarizeProduct },
    kind: { name: 'Kind', web: '/kinds/{id}', summarize: summarizeKind },
    list: { name: 'Shopping list', web: '/lists/{id}', summarize: summarizeList },
  },
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary:
      'how to name and split products, assign kinds, record weights and repeated lines, use chain notes and receipt names, and when to ask the user.',
    register: registerMcp,
  },
})

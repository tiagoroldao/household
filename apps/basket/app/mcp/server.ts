import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerOverviewTools } from '#mcp/tools/overview'
import { registerReceiptTools } from '#mcp/tools/receipts'
import { registerTripTools } from '#mcp/tools/trips'
import { registerCatalogueTools } from '#mcp/tools/catalogue'
import { registerKindTools } from '#mcp/tools/kinds'
import { registerPriceTools } from '#mcp/tools/prices'
import { registerShoppingListTools } from '#mcp/tools/shopping_lists'
import { registerPrompts } from '#mcp/prompts'

/**
 * Basket's tools and prompts, on the server the kit makes for each request
 * (app/household.ts): it adds get_guidelines, the link resources, and
 * hides write tools from read-only clients. Tools are thin: validation
 * with zod, then a call into app/services, shared with the web app. Read
 * tools carry `readOnlyHint: true`.
 */
export function registerMcp(server: McpServer) {
  registerOverviewTools(server)
  registerReceiptTools(server)
  registerTripTools(server)
  registerCatalogueTools(server)
  registerKindTools(server)
  registerPriceTools(server)
  registerShoppingListTools(server)
  registerPrompts(server)
}

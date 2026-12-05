import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { INSTRUCTIONS } from '#mcp/instructions'
import { registerOverviewTools } from '#mcp/tools/overview'
import { registerReceiptTools } from '#mcp/tools/receipts'
import { registerTripTools } from '#mcp/tools/trips'
import { registerCatalogueTools } from '#mcp/tools/catalogue'
import { registerKindTools } from '#mcp/tools/kinds'
import { registerPriceTools } from '#mcp/tools/prices'
import { registerShoppingListTools } from '#mcp/tools/shopping_lists'
import { registerPrompts } from '#mcp/prompts'
import { registerGuidelines } from '#mcp/tools/guidelines'

/**
 * The MCP server: one per request (the endpoint is stateless,
 * app/controllers/mcp_controller.ts). Tools are thin: validation with zod,
 * then a call into app/services, shared with the web app.
 */
export function createMcpServer() {
  const server = new McpServer({ name: 'basket', version: '0.2.0' }, { instructions: INSTRUCTIONS })
  registerGuidelines(server)
  registerOverviewTools(server)
  registerReceiptTools(server)
  registerTripTools(server)
  registerCatalogueTools(server)
  registerKindTools(server)
  registerPriceTools(server)
  registerShoppingListTools(server)
  registerPrompts(server)
  return server
}

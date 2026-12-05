import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { GUIDELINES } from '#mcp/guidelines'

/** The data guidelines, as a tool (every client) and as a resource */
export function registerGuidelines(server: McpServer) {
  server.registerTool(
    'get_guidelines',
    {
      description:
        "Basket's rules for consistent data: how to name and split products, record weights and repeated lines, use chain notes and receipt names, and when to ask the user. Read before your first change in a conversation.",
      inputSchema: {},
    },
    () => ({ content: [{ type: 'text', text: GUIDELINES }] })
  )

  server.registerResource(
    'guidelines',
    'basket://guidelines',
    {
      title: 'Basket guidelines',
      description: 'Rules for keeping Basket data consistent across models and sessions',
      mimeType: 'text/markdown',
    },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: GUIDELINES }] })
  )
}

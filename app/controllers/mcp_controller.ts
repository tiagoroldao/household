import type { HttpContext } from '@adonisjs/core/http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { createMcpServer } from '#mcp/server'

/**
 * The MCP endpoint, over Streamable HTTP and stateless: a fresh server per
 * request, JSON responses, no SSE. Authenticated by a member's access
 * token (app/middleware/mcp_auth_middleware.ts).
 */
export default class McpController {
  async handle({ request, response }: HttpContext) {
    if (request.method() !== 'POST') {
      return response
        .status(405)
        .header('Allow', 'POST')
        .json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null })
    }
    const server = createMcpServer()
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    // The transport writes to the raw Node response itself
    const res = response.response
    const closed = new Promise<void>((resolve) => res.once('close', () => resolve()))
    try {
      await server.connect(transport)
      await transport.handleRequest(request.request, res, request.body())
      if (!res.writableEnded) await closed
    } finally {
      await transport.close()
      await server.close()
    }
  }
}

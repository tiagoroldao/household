import type { ApiClient } from '@japa/api-client'

/**
 * JSON-RPC calls to the MCP endpoint, as an MCP client makes them over
 * Streamable HTTP.
 */

let id = 0

export function mcpRequest(client: ApiClient, token: string | null, method: string, params = {}) {
  const request = client
    .post('/mcp')
    .header('Accept', 'application/json, text/event-stream')
    .json({ jsonrpc: '2.0', id: ++id, method, params })
  return token ? request.bearerToken(token) : request
}

/** Call a tool and return its parsed JSON result (or the error text) */
export async function callTool(client: ApiClient, token: string, name: string, args: object = {}) {
  const response = await mcpRequest(client, token, 'tools/call', { name, arguments: args })
  const result = response.body().result
  const text = result.content[0].text as string
  return { isError: Boolean(result.isError), text, data: result.isError ? null : JSON.parse(text) }
}

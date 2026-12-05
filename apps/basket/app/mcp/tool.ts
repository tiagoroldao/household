import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'

/**
 * Helpers shared by the tool modules: results are JSON text, and a thrown
 * error becomes a tool error the model can read and act on (rather than a
 * protocol error).
 */

export function json(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] }
}

export function toolError(error: unknown): CallToolResult {
  const message = error instanceof Error ? error.message : String(error)
  return { isError: true, content: [{ type: 'text', text: `Error: ${message}` }] }
}

/** Wrap a handler: its return value as JSON, its errors as tool errors */
export function handler<A>(fn: (args: A) => unknown | Promise<unknown>) {
  return async (args: A): Promise<CallToolResult> => {
    try {
      return json(await fn(args))
    } catch (error) {
      return toolError(error)
    }
  }
}

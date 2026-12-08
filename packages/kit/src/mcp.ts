import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { canWrite, type Actor } from './auth/actor.js'
import type { LinkSummary } from './links.js'

/**
 * Building an app's MCP server to the standard (section 6): guidelines as a
 * tool and a resource, links as resources, write tools only for clients
 * allowed to write, and a hook to log every call (private apps).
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

/** Reads one of the app's records as a link summary; null when absent or not the actor's to see */
export type LinkSummarizer = (id: string, actor: Actor) => Promise<LinkSummary | null>

export type ToolCall = { actor: Actor; tool: string; args: unknown; write: boolean }

export type AppServerOptions = {
  appId: string
  name: string
  version: string
  /** Sent at the handshake; start with the app's name, stay about the app */
  instructions: string
  /** Markdown: how to keep the data consistent, what to clarify first */
  guidelines: string
  /** One line for the get_guidelines tool: what the guidelines cover */
  guidelinesSummary: string
  links: Record<string, { name: string; summarize: LinkSummarizer }>
  /** Called before every tool call (a private app logs it) */
  onToolCall?: (call: ToolCall) => void | Promise<void>
}

/** Anything zod (v3 or v4) */
type Schema = { safeParse(value: unknown): { success: boolean } }

/** Each server's tools' parameters, to read arguments against them before the SDK does */
const parameters = new WeakMap<McpServer, Map<string, Record<string, Schema>>>()

function shapeOf(inputSchema: unknown): Record<string, Schema> | undefined {
  if (!inputSchema || typeof inputSchema !== 'object') return undefined
  const object = inputSchema as { shape?: unknown; safeParse?: unknown }
  if (typeof object.safeParse === 'function') {
    return object.shape && typeof object.shape === 'object'
      ? (object.shape as Record<string, Schema>)
      : undefined
  }
  return inputSchema as Record<string, Schema>
}

/**
 * Some clients (Gemini) send an optional argument they have no value for
 * as null rather than leaving it out. In `tools/call` messages, drop a null
 * argument whose parameter is optional but doesn't take null, so it means
 * "left out"; a null a parameter takes ("null clears the note") stays.
 * Top-level arguments only. `message` is a JSON-RPC message or a batch.
 */
export function withoutRefusedNulls(server: McpServer, message: unknown): unknown {
  if (Array.isArray(message)) return message.map((m) => withoutRefusedNulls(server, m))
  const call = message as { method?: unknown; params?: { name?: unknown; arguments?: unknown } }
  const args = call?.params?.arguments
  if (call?.method !== 'tools/call' || !args || typeof args !== 'object' || Array.isArray(args)) {
    return message
  }
  const shape = parameters.get(server)?.get(String(call.params!.name))
  if (!shape) return message
  const kept = Object.entries(args).filter(([key, value]) => {
    const parameter = shape[key]
    return !(
      value === null &&
      parameter &&
      !parameter.safeParse(null).success &&
      parameter.safeParse(undefined).success
    )
  })
  return { ...call, params: { ...call.params, arguments: Object.fromEntries(kept) } }
}

/**
 * A server for one request, acting for `actor`. Register tools on it as on
 * any McpServer; annotate read tools with `readOnlyHint: true`. Any other
 * tool is a write tool: hidden and refused unless the actor may write.
 */
export function createAppServer(options: AppServerOptions, actor: Actor) {
  const server = new McpServer(
    { name: options.appId, title: options.name, version: options.version },
    { instructions: options.instructions }
  )
  const mayWrite = canWrite(actor, options.appId)
  const register = server.registerTool.bind(server)
  const shapes = new Map<string, Record<string, Schema>>()
  parameters.set(server, shapes)

  server.registerTool = ((name: string, config: any, callback: any) => {
    const write = config?.annotations?.readOnlyHint !== true
    const shape = shapeOf(config?.inputSchema)
    if (shape) shapes.set(name, shape)
    const wrapped = async (...args: any[]) => {
      if (write && !mayWrite) return toolError(`${name} needs the ${options.appId}:write scope`)
      await options.onToolCall?.({ actor, tool: name, args: args[0], write })
      return callback(...args)
    }
    const tool = register(name, config, wrapped)
    if (write && !mayWrite) tool.disable()
    return tool
  }) as typeof server.registerTool

  registerGuidelines(server, options)
  registerLinkResources(server, options, actor)
  return server
}

function registerGuidelines(server: McpServer, options: AppServerOptions) {
  server.registerTool(
    'get_guidelines',
    {
      description: `${options.name}'s guidelines: ${options.guidelinesSummary} Read before your first change in a conversation.`,
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    () => ({ content: [{ type: 'text', text: options.guidelines }] })
  )
  server.registerResource(
    'guidelines',
    `hh://${options.appId}/guidelines`,
    {
      title: `${options.name} guidelines`,
      description: `How to keep ${options.name}'s data consistent`,
      mimeType: 'text/markdown',
    },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: options.guidelines }] })
  )
}

function registerLinkResources(server: McpServer, options: AppServerOptions, actor: Actor) {
  for (const [type, link] of Object.entries(options.links)) {
    server.registerResource(
      type,
      new ResourceTemplate(`hh://${options.appId}/${type}/{id}`, { list: undefined }),
      { title: link.name, description: `A ${link.name} as a link summary`, mimeType: 'application/json' },
      async (uri, { id }) => {
        const summary = await link.summarize(decodeURIComponent(String(id)), actor)
        if (!summary) throw new Error(`No ${link.name} at ${uri.href}`)
        return { contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(summary) }] }
      }
    )
  }
}

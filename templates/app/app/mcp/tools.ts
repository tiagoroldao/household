import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { addItem, deleteItem, listItems } from '#services/items'

/**
 * The app's MCP tools: thin, validation with zod, then a service. Read
 * tools carry `readOnlyHint: true`; any other tool needs the write scope
 * and is hidden from read-only clients (the kit does that).
 */
export function registerTools(server: McpServer, actor: Actor) {
  server.registerTool(
    'list_items',
    {
      description: 'List every item, newest first. Each has a uri (hh://…) to link to it.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => listItems())
  )

  server.registerTool(
    'add_item',
    {
      description: 'Add an item.',
      inputSchema: { title: z.string().min(1), notes: z.string().optional() },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler((input) => addItem(input, actor))
  )

  server.registerTool(
    'delete_item',
    {
      description: 'Delete an item. Ask the user first.',
      inputSchema: { id: z.number().int() },
      annotations: { destructiveHint: true },
    },
    handler(async ({ id }) => {
      await deleteItem(id)
      return { deleted: id }
    })
  )
}

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import {
  addListItem,
  createShoppingList,
  deleteListItem,
  getShoppingList,
  listSummaries,
  updateListItem,
  updateShoppingList,
} from '#services/shopping_lists'
import { handler } from '#mcp/tool'
import { id } from '#mcp/schemas'

export function registerShoppingListTools(server: McpServer) {
  server.registerTool(
    'get_lists',
    {
      annotations: { readOnlyHint: true },
      description: 'Shopping lists with item counts.',
      inputSchema: { includeArchived: z.boolean().default(false) },
    },
    handler(({ includeArchived }) => listSummaries(includeArchived))
  )

  server.registerTool(
    'get_list',
    {
      annotations: { readOnlyHint: true },
      description: 'A shopping list with its items.',
      inputSchema: { shoppingListId: id() },
    },
    handler(({ shoppingListId }) => getShoppingList(shoppingListId))
  )

  server.registerTool(
    'create_list',
    {
      annotations: { readOnlyHint: false, destructiveHint: false },
      description: 'Create a shopping list, optionally with items.',
      inputSchema: { name: z.string().min(1), items: z.array(z.string()).optional() },
    },
    handler(({ name, items }) => createShoppingList(name, items))
  )

  server.registerTool(
    'add_list_items',
    {
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        'Add items to a list. Pass productId when that product is wanted, or kindId when any product of the kind will do; otherwise an obvious kind, else an obvious product, is linked.',
      inputSchema: {
        shoppingListId: id(),
        items: z
          .array(
            z.object({
              text: z.string().min(1),
              productId: id().optional(),
              kindId: id().optional(),
              quantity: z.number().positive().optional(),
              note: z.string().optional(),
            })
          )
          .min(1),
      },
    },
    handler(async ({ shoppingListId, items }) => {
      for (const item of items) await addListItem(shoppingListId, item)
      return getShoppingList(shoppingListId)
    })
  )

  server.registerTool(
    'update_list_item',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        'Edit, check or uncheck a list item, or link it to a product or a kind (naming one clears the other).',
      inputSchema: {
        itemId: id(),
        text: z.string().min(1).optional(),
        productId: id().nullish(),
        kindId: id().nullish(),
        quantity: z.number().positive().optional(),
        note: z.string().optional(),
        checked: z.boolean().optional(),
      },
    },
    handler(({ itemId, ...changes }) => updateListItem(itemId, changes))
  )

  server.registerTool(
    'remove_list_item',
    {
      annotations: { readOnlyHint: false, destructiveHint: true },
      description: 'Delete an item from a list.',
      inputSchema: { itemId: id() },
    },
    handler(async ({ itemId }) => {
      await deleteListItem(itemId)
      return { ok: true }
    })
  )

  server.registerTool(
    'archive_list',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description: 'Archive (or unarchive) a shopping list.',
      inputSchema: { shoppingListId: id(), archived: z.boolean().default(true) },
    },
    handler(({ shoppingListId, archived }) => updateShoppingList(shoppingListId, { archived }))
  )
}

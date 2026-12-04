import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import {
  createProduct,
  createStore,
  findStores,
  listProducts,
  listStores,
  matchReceiptLines,
  mergeProducts,
  updateProduct,
  updateStore,
} from '#services/catalogue'
import { handler } from '#mcp/tool'
import { id, productInput } from '#mcp/schemas'

export function registerCatalogueTools(server: McpServer) {
  // ---------- stores ----------
  server.registerTool(
    'find_store',
    {
      description:
        'Fuzzy-search known stores by name, chain or alias (as printed on a receipt header).',
      inputSchema: { query: z.string() },
    },
    handler(async ({ query }) => {
      const stores = await listStores()
      return {
        matches: await findStores(query),
        allStores: stores.map((s) => ({ id: s.id, name: s.name })),
      }
    })
  )

  server.registerTool(
    'create_store',
    {
      description:
        "Create a store. name = recognisable name including the branch (e.g. 'Esselunga Viale Piave'); chain = 'Esselunga'.",
      inputSchema: {
        name: z.string().min(1),
        chain: z.string().optional(),
        location: z.string().optional(),
        aliases: z.array(z.string()).optional(),
      },
    },
    handler((args) => createStore(args))
  )

  server.registerTool(
    'update_store',
    {
      description: 'Edit a store, or replace its list of aliases.',
      inputSchema: {
        storeId: id(),
        name: z.string().min(1).optional(),
        chain: z.string().optional(),
        location: z.string().optional(),
        aliases: z.array(z.string()).optional(),
      },
    },
    handler(({ storeId, ...changes }) => updateStore(storeId, changes))
  )

  // ---------- products ----------
  server.registerTool(
    'match_receipt_lines',
    {
      description:
        'For raw receipt lines, return known mappings (same text saved before) and fuzzy product candidates. Use before saving a receipt.',
      inputSchema: { lines: z.array(z.string()).min(1), storeId: id().optional() },
    },
    handler(({ lines, storeId }) => matchReceiptLines(lines, storeId))
  )

  server.registerTool(
    'search_products',
    {
      description: 'Search the product catalogue (empty query = all products).',
      inputSchema: { query: z.string().optional(), limit: z.number().int().positive().default(30) },
    },
    handler(async ({ query, limit }) => {
      const products = await listProducts(query)
      return products.slice(0, limit)
    })
  )

  server.registerTool(
    'create_product',
    {
      description: 'Create a catalogue product.',
      inputSchema: { ...productInput.shape, aliases: z.array(z.string()).optional() },
    },
    handler((args) => createProduct(args))
  )

  server.registerTool(
    'update_product',
    {
      description: 'Edit a product (name, brand, category, size, aliases).',
      inputSchema: {
        productId: id(),
        ...productInput.partial().shape,
        aliases: z.array(z.string()).optional(),
      },
    },
    handler(({ productId, ...changes }) => updateProduct(productId, changes))
  )

  server.registerTool(
    'merge_products',
    {
      description:
        'Merge a duplicate product into another: its history, list items and aliases move over, and the duplicate is deleted.',
      inputSchema: { keepProductId: id(), duplicateProductId: id() },
    },
    handler(({ keepProductId, duplicateProductId }) =>
      mergeProducts(keepProductId, duplicateProductId)
    )
  )
}

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import {
  createProduct,
  createStore,
  findStores,
  listChains,
  updateChain,
  listProducts,
  listStores,
  matchReceiptLines,
  mergeProducts,
  updateProduct,
  updateStore,
} from '#services/catalogue'
import { deleteReceiptName, listReceiptNames, setReceiptName } from '#services/receipt_names'
import { handler } from '#mcp/tool'
import { id, productInput } from '#mcp/schemas'

export function registerCatalogueTools(server: McpServer) {
  // ---------- stores ----------
  server.registerTool(
    'find_store',
    {
      annotations: { readOnlyHint: true },
      description:
        "Fuzzy-search known stores by name, chain or alias (as printed on a receipt header). Each store has its chain's chainNotes: how that chain's receipts print things; read them before reading a receipt.",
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
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        "Create a store. name = recognisable name including the branch (e.g. 'Esselunga Viale Piave'); chain = 'Esselunga' (an existing chain is reused, spaces and case ignored).",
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
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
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

  server.registerTool(
    'list_chains',
    {
      annotations: { readOnlyHint: true },
      description: 'Chains with their notes, own brands and stores.',
      inputSchema: {},
    },
    handler(() => listChains())
  )

  server.registerTool(
    'update_chain',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Rename a chain, replace its notes (how its receipts print things, for the next reader: e.g. 'Repeated items print as separate lines', 'Counter goods print no weight'), or replace its own brands. Notes and own brands are replaced as a whole: keep what is still true.",
      inputSchema: {
        chainId: id(),
        name: z.string().min(1).optional(),
        notes: z.string().nullish().describe('The full notes; null clears them'),
        ownBrands: z
          .array(z.string().min(1))
          .optional()
          .describe(
            "The chain's own (store) brands, e.g. ['Selex'] for Emisfero: its own-brand products are compared with other chains' own brands. The full list; [] clears it"
          ),
      },
    },
    handler(({ chainId, ...changes }) => updateChain(chainId, changes))
  )

  // ---------- products ----------
  server.registerTool(
    'match_receipt_lines',
    {
      annotations: { readOnlyHint: true },
      description:
        "For raw receipt lines: receiptName = what the text means at this store's chain (use it, and follow its note); ambiguous = the text can mean any of these products there, so receiptName is null: choose one from the receipt, their notes and lastPrice, and ask the user unless that clearly settles it, never just take the first; elsewhere = the same text at other chains (hints); candidates = fuzzy product matches. Use before saving a receipt; pass storeId.",
      inputSchema: { lines: z.array(z.string()).min(1), storeId: id().optional() },
    },
    handler(({ lines, storeId }) => matchReceiptLines(lines, storeId))
  )

  server.registerTool(
    'set_receipt_name',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Record what a text printed on receipts means at a store's chain: the product, and a note for what the receipt doesn't say (e.g. 'XXL = size 7'). Use when the user explains a line. If the text already means another product there, nothing changes and a conflict is returned: ask the user, then call again with override: true (it only means this one) or alsoMeans: true (it can mean either; give each product a note on how to tell it apart). For a text that varies from receipt to receipt (a weight or price printed in it), pass pattern: true and put * where it varies.",
      inputSchema: {
        storeId: id().describe('Any store of the chain'),
        text: z
          .string()
          .min(1)
          .describe(
            "As printed on the receipt; with pattern, * stands for any whole words or none: 'PANE T. 0 MANTOVANA *'"
          ),
        productId: id(),
        note: z.string().nullish().describe('Replaces the note; null clears it'),
        pattern: z.boolean().optional().describe('* in the text stands for any words'),
        override: z
          .boolean()
          .optional()
          .describe('After the user confirmed: this product replaces every other meaning'),
        alsoMeans: z
          .boolean()
          .optional()
          .describe('After the user confirmed: add this product to what the text can mean'),
      },
    },
    handler((args) => setReceiptName(args))
  )

  server.registerTool(
    'list_receipt_names',
    {
      annotations: { readOnlyHint: true },
      description:
        "Receipt names (text as printed, or a pattern -> product, with notes; alsoMeans lists the other products of an ambiguous text) at a store's chain, or of a product.",
      inputSchema: { storeId: id().optional(), productId: id().optional() },
    },
    handler((args) => listReceiptNames(args))
  )

  server.registerTool(
    'remove_receipt_name',
    {
      annotations: { readOnlyHint: false, destructiveHint: true },
      description: 'Forget a wrong receipt name.',
      inputSchema: { receiptNameId: id() },
    },
    handler(async ({ receiptNameId }) => {
      await deleteReceiptName(receiptNameId)
      return { removed: receiptNameId }
    })
  )

  server.registerTool(
    'search_products',
    {
      annotations: { readOnlyHint: true },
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
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        'Create a catalogue product. Aliases are search words, not receipt texts (those are learnt per chain when lines are saved).',
      inputSchema: { ...productInput.shape, aliases: z.array(z.string()).optional() },
    },
    handler((args) => createProduct(args))
  )

  server.registerTool(
    'update_product',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        'Edit a product (name, brand, category, size, aliases). Aliases are search words (e.g. "latte"); receipt texts are receipt names.',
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
      annotations: { readOnlyHint: false, destructiveHint: true },
      description:
        'Merge a duplicate product into another: its history, list items, receipt names and aliases move over, and the duplicate is deleted.',
      inputSchema: { keepProductId: id(), duplicateProductId: id() },
    },
    handler(({ keepProductId, duplicateProductId }) =>
      mergeProducts(keepProductId, duplicateProductId)
    )
  )
}

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { PRICE_BASES } from '#shared/unit_prices'
import { createKind, listKinds, updateKind } from '#services/kinds'
import { handler } from '#mcp/tool'
import { id } from '#mcp/schemas'

export function registerKindTools(server: McpServer) {
  server.registerTool(
    'list_kinds',
    {
      description:
        'Kinds: what the household shops for ("Basmati rice"), grouping interchangeable products for price comparison. With a query, the best matches. Check here before creating a kind.',
      inputSchema: { query: z.string().optional() },
    },
    handler(({ query }) => listKinds(query))
  )

  server.registerTool(
    'create_kind',
    {
      description:
        'Create a kind: products the household treats as interchangeable ("Basmati rice", "Whole milk"), compared per basis. Not a category: as narrow as what the household would swap.',
      inputSchema: {
        name: z.string().min(1),
        basis: z.enum(PRICE_BASES).describe('What prices compare per: kg, l or pcs'),
        notes: z.string().optional(),
      },
    },
    handler((args) => createKind(args))
  )

  server.registerTool(
    'update_kind',
    {
      description:
        "Rename a kind, change its basis, or replace its notes. A product's kind is set with update_product.",
      inputSchema: {
        kindId: id(),
        name: z.string().min(1).optional(),
        basis: z.enum(PRICE_BASES).optional(),
        notes: z.string().nullish(),
      },
    },
    handler(({ kindId, ...changes }) => updateKind(kindId, changes))
  )
}

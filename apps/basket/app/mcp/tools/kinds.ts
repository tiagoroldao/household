import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { PRICE_BASES } from '#shared/unit_prices'
import {
  createKind,
  listKindMerges,
  listKinds,
  mergeKinds,
  unmergeKind,
  updateKind,
} from '#services/kinds'
import { handler } from '#mcp/tool'
import { id } from '#mcp/schemas'

const brandMatters = z
  .boolean()
  .nullable()
  .describe(
    "true: the brand is part of what it is (a soda): find out the brand, ask if the receipt doesn't show it. false: any brand will do (Grana Padano): never ask about the brand. null: not decided yet: ask the user once, then set it."
  )

export function registerKindTools(server: McpServer) {
  server.registerTool(
    'list_kinds',
    {
      annotations: { readOnlyHint: true },
      description:
        'Kinds: what the household shops for ("Basmati rice"), grouping interchangeable products for price comparison. With a query, the best matches. Check here before creating a kind.',
      inputSchema: { query: z.string().optional() },
    },
    handler(({ query }) => listKinds(query))
  )

  server.registerTool(
    'create_kind',
    {
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        'Create a kind: products the household treats as interchangeable ("Basmati rice", "Whole milk"), compared per basis. Not a category: as narrow as what the household would swap.',
      inputSchema: {
        name: z.string().min(1),
        basis: z.enum(PRICE_BASES).describe('What prices compare per: kg, l or pcs'),
        brandMatters: brandMatters.optional(),
        notes: z.string().optional(),
      },
    },
    handler((args) => createKind(args))
  )

  server.registerTool(
    'update_kind',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Rename a kind, change its basis or whether its brand matters, or replace its notes. A product's kind is set with update_product.",
      inputSchema: {
        kindId: id(),
        name: z.string().min(1).optional(),
        basis: z.enum(PRICE_BASES).optional(),
        brandMatters: brandMatters.optional(),
        notes: z.string().nullish(),
      },
    },
    handler(({ kindId, ...changes }) => updateKind(kindId, changes))
  )

  server.registerTool(
    'merge_kinds',
    {
      annotations: { readOnlyHint: false, destructiveHint: true },
      description:
        'Merge a duplicate kind into another (two kinds for the same thing): its products and list items move over, the kept kind takes its brandMatters when it has none and its notes, and the duplicate is deleted. Both must have the same basis. Ask the user first. It can be undone with unmerge_kind.',
      inputSchema: { keepKindId: id(), duplicateKindId: id() },
    },
    handler(({ keepKindId, duplicateKindId }) => mergeKinds(keepKindId, duplicateKindId))
  )

  server.registerTool(
    'list_kind_merges',
    {
      annotations: { readOnlyHint: true },
      description:
        'The kinds merged into a kind, latest first, with what they had: for unmerge_kind.',
      inputSchema: { kindId: id() },
    },
    handler(({ kindId }) => listKindMerges(kindId))
  )

  server.registerTool(
    'unmerge_kind',
    {
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        'Undo a merge (list_kind_merges): the merged kind is created again (a new id), with its products and list items that are still in the kept kind, and the kept kind gets back its brandMatters and notes unless they changed since.',
      inputSchema: { mergeId: id() },
    },
    handler(({ mergeId }) => unmergeKind(mergeId))
  )
}

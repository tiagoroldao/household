import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import {
  compareStores,
  compareStoresForList,
  kindPrices,
  productPrices,
  recentPriceChanges,
  spendingSummary,
  tripPriceReport,
} from '#services/prices'
import { handler } from '#mcp/tool'
import { date, id } from '#mcp/schemas'
import { CHEAPEST_WINDOW_DAYS } from '#shared/unit_prices'

export function registerPriceTools(server: McpServer) {
  server.registerTool(
    'get_product_prices',
    {
      annotations: { readOnlyHint: true },
      description:
        'Price history of a product: latest/min/max price per store, normalised per kg/l/piece, and the cheapest store.',
      inputSchema: { productId: id() },
    },
    handler(({ productId }) => productPrices(productId))
  )

  server.registerTool(
    'get_kind_prices',
    {
      annotations: { readOnlyHint: true },
      description: `A kind's prices at each store: usual (the latest purchase there, whichever product) and cheapest (lowest per kg / l / piece in the last ${CHEAPEST_WINDOW_DAYS} days) and ownBrand (the cheapest of the chain's own brands in that window), with its products and whether they are comparable (size or weight known).`,
      inputSchema: { kindId: id() },
    },
    handler(({ kindId }) => kindPrices(kindId))
  )

  server.registerTool(
    'trip_price_report',
    {
      annotations: { readOnlyHint: true },
      description:
        "For each line of a trip: the change vs the previous purchase of that product at the same store, and the cheapest comparable purchase at another store recently. bestElsewhere.compared says what it compares with: own_brand (a chain's own brand vs the other chains' own brands of its kind), brand (the kind's brand matters: the same brand, any size), kind (any product of the kind), product (the product itself); sameProduct says if it is the same one.",
      inputSchema: {
        tripId: id(),
        compareWithinDays: z.number().int().positive().default(CHEAPEST_WINDOW_DAYS),
      },
    },
    handler(({ tripId, compareWithinDays }) => tripPriceReport(tripId, compareWithinDays))
  )

  server.registerTool(
    'price_changes',
    {
      annotations: { readOnlyHint: true },
      description:
        'Products whose price changed at a store between the last two purchases, within the last N days.',
      inputSchema: {
        days: z.number().int().positive().default(60),
        minChangePct: z.number().min(0).default(1),
      },
    },
    handler(({ days, minChangePct }) => recentPriceChanges(days, minChangePct))
  )

  server.registerTool(
    'compare_stores',
    {
      annotations: { readOnlyHint: true },
      description:
        'Estimate what a shopping list, or a set of products and kinds, costs at each store from the latest known prices (for a kind: the product usually bought there), plus the cheapest split across stores.',
      inputSchema: {
        shoppingListId: id().optional(),
        productIds: z.array(id()).optional(),
        kindIds: z.array(id()).optional(),
      },
    },
    handler(({ shoppingListId, productIds = [], kindIds = [] }) => {
      if (shoppingListId !== undefined) return compareStoresForList(shoppingListId)
      if (!productIds.length && !kindIds.length) {
        throw new Error('shoppingListId, productIds or kindIds is required')
      }
      return compareStores([
        ...productIds.map((productId) => ({ productId })),
        ...kindIds.map((kindId) => ({ kindId })),
      ])
    })
  )

  server.registerTool(
    'spending_summary',
    {
      annotations: { readOnlyHint: true },
      description: 'Spending by store, category and month in a date range.',
      inputSchema: { from: date().optional(), to: date().optional() },
    },
    handler(({ from, to }) => spendingSummary(from, to))
  )
}

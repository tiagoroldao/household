import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import {
  compareStoresForList,
  compareStoresForProducts,
  productPrices,
  recentPriceChanges,
  spendingSummary,
  tripPriceReport,
} from '#services/prices'
import { handler } from '#mcp/tool'
import { date, id } from '#mcp/schemas'

export function registerPriceTools(server: McpServer) {
  server.registerTool(
    'get_product_prices',
    {
      description:
        'Price history of a product: latest/min/max price per store, normalised per kg/l/piece, and the cheapest store.',
      inputSchema: { productId: id() },
    },
    handler(({ productId }) => productPrices(productId))
  )

  server.registerTool(
    'trip_price_report',
    {
      description:
        'For each line of a trip: the change vs the previous purchase at the same store, and the best recent price elsewhere.',
      inputSchema: { tripId: id(), compareWithinDays: z.number().int().positive().default(120) },
    },
    handler(({ tripId, compareWithinDays }) => tripPriceReport(tripId, compareWithinDays))
  )

  server.registerTool(
    'price_changes',
    {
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
      description:
        'Estimate what a shopping list (or set of products) costs at each store from the latest known prices, plus the cheapest split across stores.',
      inputSchema: { shoppingListId: id().optional(), productIds: z.array(id()).optional() },
    },
    handler(({ shoppingListId, productIds }) => {
      if (shoppingListId !== undefined) return compareStoresForList(shoppingListId)
      if (productIds?.length) return compareStoresForProducts(productIds)
      throw new Error('shoppingListId or productIds is required')
    })
  )

  server.registerTool(
    'spending_summary',
    {
      description: 'Spending by store, category and month in a date range.',
      inputSchema: { from: date().optional(), to: date().optional() },
    },
    handler(({ from, to }) => spendingSummary(from, to))
  )
}

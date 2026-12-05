import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { listTrips, pendingReceipts } from '#services/trips'
import { listSummaries } from '#services/shopping_lists'
import { listProducts, listStores } from '#services/catalogue'
import { handler } from '#mcp/tool'

export function registerOverviewTools(server: McpServer) {
  server.registerTool(
    'get_overview',
    {
      annotations: { readOnlyHint: true },
      description:
        'Snapshot of the household data: pending receipts, recent trips, open lists, stores. A good first call.',
      inputSchema: {},
    },
    handler(async () => {
      const stores = await listStores()
      const products = await listProducts()
      return {
        pendingReceipts: await pendingReceipts(),
        recentTrips: await listTrips(undefined, 10),
        openLists: await listSummaries(),
        stores: stores.map((s) => ({ id: s.id, name: s.name, chain: s.chain })),
        productCount: products.length,
      }
    })
  )
}

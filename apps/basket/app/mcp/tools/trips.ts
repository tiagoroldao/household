import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { PURCHASE_UNITS } from '#shared/statuses'
import { createTrip, getTrip, listTrips, updatePurchase, updateTrip } from '#services/trips'
import { handler } from '#mcp/tool'
import { date, id, tripStatus } from '#mcp/schemas'

export function registerTripTools(server: McpServer) {
  server.registerTool(
    'create_trip',
    {
      annotations: { readOnlyHint: false, destructiveHint: false },
      description:
        'Start a shopping trip (a visit to a store), optionally linked to a shopping list.',
      inputSchema: {
        title: z.string().optional(),
        storeId: id().optional(),
        shoppingListId: id().optional(),
        date: date().optional().describe('YYYY-MM-DD, default today'),
        notes: z.string().optional(),
      },
    },
    handler((args) => createTrip(args))
  )

  server.registerTool(
    'list_trips',
    {
      annotations: { readOnlyHint: true },
      description:
        'Shopping trips, newest first. Filter by status: open | to_parse | parsed | reviewed.',
      inputSchema: {
        status: tripStatus.optional(),
        limit: z.number().int().positive().default(20),
      },
    },
    handler(({ status, limit }) => listTrips(status, limit))
  )

  server.registerTool(
    'get_trip',
    {
      annotations: { readOnlyHint: true },
      description: 'A trip with its receipts and saved lines.',
      inputSchema: { tripId: id() },
    },
    handler(({ tripId }) => getTrip(tripId))
  )

  server.registerTool(
    'update_trip',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Edit a trip (store, date, total, title, notes, list, status — set 'reviewed' once the user confirmed the data).",
      inputSchema: {
        tripId: id(),
        title: z.string().optional(),
        storeId: id().optional(),
        shoppingListId: id().optional(),
        date: date().optional(),
        totalAmount: z.number().optional(),
        status: tripStatus.optional(),
        notes: z.string().optional(),
      },
    },
    handler(({ tripId, ...changes }) => updateTrip(tripId, changes))
  )

  server.registerTool(
    'update_purchase',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Fix one saved receipt line (re-link it to another product, correct a weight or price). The unit price follows a new quantity or total unless given. Also how an ambiguous line gets its product once the user says which it is. Re-linking teaches the text's receipt name at the chain; if it means only other products there, the result has a conflict and the receipt name is unchanged: overrideReceiptName replaces them, set_receipt_name with alsoMeans adds this one.",
      inputSchema: {
        purchaseId: id(),
        productId: id().nullish(),
        rawText: z.string().optional(),
        quantity: z.number().positive().optional(),
        unit: z.enum(PURCHASE_UNITS).optional(),
        unitPrice: z.number().optional(),
        lineTotal: z.number().optional(),
        discount: z.number().min(0).optional(),
        overrideReceiptName: z.boolean().optional(),
      },
    },
    handler(({ purchaseId, ...changes }) => updatePurchase(purchaseId, changes))
  )
}

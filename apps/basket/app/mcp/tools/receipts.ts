import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { RECEIPT_STATUSES } from '#shared/statuses'
import { getReceipt, getTrip, pendingReceipts, setReceiptStatus } from '#services/trips'
import { receiptForLLM } from '#services/receipt_images'
import { saveParsedReceipt } from '#services/receipt_parsing'
import { getStore } from '#services/catalogue'
import { handler, toolError } from '#mcp/tool'
import { date, id, purchaseInput } from '#mcp/schemas'

export function registerReceiptTools(server: McpServer) {
  server.registerTool(
    'list_pending_receipts',
    {
      annotations: { readOnlyHint: true },
      description: "Receipts uploaded but not yet parsed (status 'to_parse'), oldest first.",
      inputSchema: {},
    },
    handler(() => pendingReceipts())
  )

  server.registerTool(
    'get_receipt_image',
    {
      annotations: { readOnlyHint: true },
      description:
        'Return the receipt photo. Tall receipts are split into overlapping parts (top to bottom) so small print stays readable.',
      inputSchema: {
        receiptId: id(),
        rotate: z
          .number()
          .int()
          .optional()
          .describe('Extra clockwise rotation in degrees (90/180/270) if the photo is sideways'),
      },
    },
    async ({ receiptId, rotate }) => {
      try {
        const receipt = await getReceipt(receiptId)
        const trip = await getTrip(receipt.tripId)
        const parts = await receiptForLLM(receipt.fileName, { rotate })
        const store = trip.storeId ? await getStore(trip.storeId) : null
        const about = {
          receiptId,
          tripId: trip.id,
          status: receipt.status,
          tripDate: trip.date,
          tripStore: trip.storeName,
          chain: store?.chain ?? null,
          chainNotes: store?.chainNotes ?? null,
          chainOwnBrands: store?.chainOwnBrands ?? [],
          tripNotes: trip.notes,
          parts: parts.length,
        }
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(about) },
            ...parts.flatMap((p) => [
              { type: 'text' as const, text: p.label },
              { type: 'image' as const, data: p.data, mimeType: p.mimeType },
            ]),
          ],
        }
      } catch (error) {
        return toolError(error)
      }
    }
  )

  server.registerTool(
    'save_parsed_receipt',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Store the parsed lines of a receipt (or of a trip without photo), set the trip's store/date/total, mark the receipt parsed, tick bought items off the trip's shopping list, and return a price report (rises vs last time, cheaper elsewhere). ambiguousLines in the result are lines saved without a product whose text can mean several: ask the user, then link them with update_purchase. Pass receiptId, or tripId when the user shared the receipt directly in the chat.",
      inputSchema: {
        receiptId: id().optional(),
        tripId: id().optional(),
        storeId: id().optional(),
        date: date().optional().describe('YYYY-MM-DD as printed on the receipt'),
        totalAmount: z.number().optional().describe('Total paid as printed'),
        items: z.array(purchaseInput).min(1),
        replace: z
          .boolean()
          .default(true)
          .describe('Replace lines previously saved for this receipt (re-parse)'),
        notes: z
          .string()
          .optional()
          .describe('Parsing notes: unreadable lines, total mismatch, etc.'),
      },
    },
    handler((args) => saveParsedReceipt(args))
  )

  server.registerTool(
    'mark_receipt',
    {
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      description:
        "Set a receipt's status by hand: 'error' if unreadable or not a receipt, 'to_parse' to queue it again.",
      inputSchema: {
        receiptId: id(),
        status: z.enum(RECEIPT_STATUSES),
        notes: z.string().optional(),
      },
    },
    handler(({ receiptId, status, notes }) => setReceiptStatus(receiptId, status, notes))
  )
}

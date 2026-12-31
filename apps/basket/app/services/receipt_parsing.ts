import type {
  ProductView,
  ReceiptNameConflict,
  ReceiptNameMeaning,
  TripPriceReport,
} from '#shared/views'
import { round } from '#shared/unit_prices'
import {
  checkOffShoppingList,
  getReceipt,
  getTrip,
  recordPurchases,
  setReceiptStatus,
  updateTrip,
  type PurchaseInput,
} from '#services/trips'
import { ambiguousMeanings } from '#services/receipt_names'
import { tripPriceReport } from '#services/prices'

export interface ParsedReceipt {
  /** The receipt read; or tripId for one shared directly in a chat */
  receiptId?: number
  tripId?: number
  storeId?: number
  /** YYYY-MM-DD as printed */
  date?: string
  /** Total paid as printed */
  totalAmount?: number
  items: PurchaseInput[]
  /** Replace the lines saved before for this receipt (re-parse) */
  replace?: boolean
  /** Unreadable lines, a total mismatch… */
  notes?: string
}

export interface ParsedReceiptResult {
  savedLines: number
  createdProducts: Pick<ProductView, 'id' | 'name'>[]
  /**
   * Lines whose text already means another product at this chain: saved as
   * given, but the receipt name was left unchanged. Resolve each one with the
   * user, then set_receipt_name with override or alsoMeans, or fix the line.
   */
  receiptNameConflicts: ReceiptNameConflict[]
  /**
   * Lines saved without a product whose text can mean several: link each one
   * with update_purchase once the user has said which it is.
   */
  ambiguousLines: { purchaseId: number; text: string; meanings: ReceiptNameMeaning[] }[]
  sumOfLines: number
  totalAmount: number | null
  /** Sum of lines minus the printed total, when they differ by more than a cent */
  totalMismatch: number | null
  listItemsCheckedOff: number
  priceReport: TripPriceReport
}

/**
 * The end of the receipt workflow (app/mcp/instructions.ts): set the
 * Trip's store, date and total, save the lines, mark the receipt parsed,
 * tick the shopping list, and report on prices.
 */
export async function saveParsedReceipt(input: ParsedReceipt): Promise<ParsedReceiptResult> {
  const receipt = input.receiptId !== undefined ? await getReceipt(input.receiptId) : null
  const tripId = receipt?.tripId ?? input.tripId
  if (tripId === undefined) throw new Error('receiptId or tripId is required')
  await updateTrip(tripId, {
    storeId: input.storeId,
    date: input.date,
    totalAmount: input.totalAmount,
  })
  const { createdProducts, receiptNameConflicts } = await recordPurchases(
    tripId,
    input.receiptId ?? null,
    input.items,
    {
      replace: input.replace ?? true,
    }
  )
  if (input.receiptId !== undefined && input.notes) {
    await setReceiptStatus(input.receiptId, 'parsed', input.notes)
  }
  const listItemsCheckedOff = await checkOffShoppingList(tripId)
  const sumOfLines = round(input.items.reduce((sum, i) => sum + i.lineTotal, 0))
  const total = input.totalAmount ?? null
  return {
    savedLines: input.items.length,
    createdProducts: createdProducts.map((p) => ({ id: p.id, name: p.name })),
    receiptNameConflicts,
    ambiguousLines: await ambiguousLines(tripId, input.receiptId),
    sumOfLines,
    totalAmount: total,
    totalMismatch:
      total !== null && Math.abs(sumOfLines - total) > 0.01 ? round(sumOfLines - total) : null,
    listItemsCheckedOff,
    priceReport: await tripPriceReport(tripId),
  }
}

/** The receipt's lines (or the Trip's) still to be told apart */
async function ambiguousLines(
  tripId: number,
  receiptId?: number
): Promise<ParsedReceiptResult['ambiguousLines']> {
  const { storeId, purchases } = await getTrip(tripId)
  const open = purchases.filter(
    (p) => !p.productId && p.rawText && (receiptId === undefined || p.receiptId === receiptId)
  )
  if (!storeId || !open.length) return []
  const meaningsOf = await ambiguousMeanings(
    open.map((p) => p.rawText!),
    storeId
  )
  return open
    .map((p) => ({ purchaseId: p.id, text: p.rawText!, meanings: meaningsOf(p.rawText!) }))
    .filter((line) => line.meanings.length > 0)
}

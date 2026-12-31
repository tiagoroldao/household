import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Trip from '#models/trip'
import Receipt from '#models/receipt'
import Purchase from '#models/purchase'
import Product from '#models/product'
import ListItem from '#models/list_item'
import { similarity } from '#shared/matching'
import { round } from '#shared/unit_prices'
import type { PurchaseUnit, ReceiptStatus, TripStatus } from '#shared/statuses'
import type {
  PendingReceipt,
  ProductView,
  PurchaseView,
  ReceiptNameConflict,
  ReceiptNameResult,
  TripSummary,
  TripView,
} from '#shared/views'
import { isoDate, purchaseView, receiptView, uriFor } from '#services/views'
import { createProduct, definedOnly, type ProductInput } from '#services/catalogue'
import { learnReceiptName } from '#services/receipt_names'
import { deleteReceiptFile } from '#services/receipt_images'

/**
 * Trips (shopping trips), their receipts and their lines (Purchases).
 * A Trip's status follows its receipts (shared/statuses.ts).
 */

const SUMMARY_COUNTS = [
  db.raw('(SELECT COUNT(*) FROM receipts WHERE receipts.trip_id = trips.id) AS receipt_count'),
  db.raw(
    "(SELECT COUNT(*) FROM receipts WHERE receipts.trip_id = trips.id AND receipts.status = 'to_parse') AS pending_receipts"
  ),
  db.raw('(SELECT COUNT(*) FROM purchases WHERE purchases.trip_id = trips.id) AS item_count'),
]

function tripSummary(t: Trip): TripSummary {
  return {
    id: t.id,
    uri: uriFor('trip', t.id),
    title: t.title,
    date: isoDate(t.date),
    status: t.status,
    storeId: t.storeId,
    storeName: t.store?.name ?? null,
    shoppingListId: t.shoppingListId,
    totalAmount: t.totalAmount,
    currency: t.currency,
    receiptCount: Number(t.$extras.receipt_count ?? 0),
    pendingReceipts: Number(t.$extras.pending_receipts ?? 0),
    itemCount: Number(t.$extras.item_count ?? 0),
  }
}

/** Trips, newest first, optionally of one status */
export async function listTrips(status?: TripStatus, limit?: number): Promise<TripSummary[]> {
  const query = Trip.query()
    .select('trips.*')
    .select(...SUMMARY_COUNTS)
    .preload('store')
    .orderBy('date', 'desc')
    .orderBy('id', 'desc')
  if (status) query.where('status', status)
  if (limit) query.limit(limit)
  const trips = await query
  return trips.map(tripSummary)
}

export async function getTrip(id: number): Promise<TripView> {
  const trip = await Trip.query()
    .select('trips.*')
    .select(...SUMMARY_COUNTS)
    .where('id', id)
    .preload('store')
    .preload('receipts', (q) => q.orderBy('id'))
    .preload('purchases', (q) => q.preload('product').orderBy('id'))
    .firstOrFail()
  const purchases = trip.purchases.map(purchaseView)
  return {
    ...tripSummary(trip),
    notes: trip.notes,
    receipts: trip.receipts.map(receiptView),
    purchases,
    itemsTotal: round(purchases.reduce((sum, p) => sum + p.lineTotal, 0)),
  }
}

export interface TripInput {
  title?: string | null
  storeId?: number | null
  shoppingListId?: number | null
  /** YYYY-MM-DD, today when left out */
  date?: string | null
  notes?: string | null
}

export async function createTrip(input: TripInput = {}): Promise<TripView> {
  const trip = await Trip.create({
    title: input.title ?? null,
    storeId: input.storeId ?? null,
    shoppingListId: input.shoppingListId ?? null,
    date: input.date ? DateTime.fromISO(input.date) : DateTime.now(),
    notes: input.notes ?? null,
    status: 'open',
    currency: 'EUR',
  })
  return getTrip(trip.id)
}

export interface TripUpdate extends Omit<TripInput, 'date'> {
  date?: string
  status?: TripStatus
  totalAmount?: number | null
  currency?: string
}

export async function updateTrip(id: number, input: TripUpdate): Promise<TripView> {
  const trip = await Trip.findOrFail(id)
  const { date, ...rest } = definedOnly(input)
  trip.merge(rest)
  if (date) trip.date = DateTime.fromISO(date)
  await trip.save()
  return getTrip(id)
}

/** Delete a Trip with its receipts (photos included) and lines */
export async function deleteTrip(id: number) {
  const trip = await Trip.findOrFail(id)
  const receipts = await Receipt.query().where('trip_id', id)
  await trip.delete()
  for (const r of receipts) await deleteReceiptFile(r.fileName)
}

// ---------- receipts ----------

export async function addReceipt(tripId: number, fileName: string, mime: string) {
  await Trip.findOrFail(tripId)
  const receipt = await Receipt.create({ tripId, fileName, mime, status: 'to_parse' })
  await refreshTripStatus(tripId)
  return receiptView(receipt)
}

export async function getReceipt(id: number) {
  return Receipt.findOrFail(id)
}

export async function setReceiptStatus(id: number, status: ReceiptStatus, notes?: string | null) {
  const receipt = await Receipt.findOrFail(id)
  receipt.status = status
  if (notes !== undefined) receipt.parseNotes = notes
  await receipt.save()
  await refreshTripStatus(receipt.tripId)
  return receiptView(receipt)
}

/** Receipts waiting for the LLM, oldest first */
export async function pendingReceipts(): Promise<PendingReceipt[]> {
  const receipts = await Receipt.query()
    .where('status', 'to_parse')
    .preload('trip', (q) => q.preload('store'))
    .orderBy('created_at')
    .orderBy('id')
  return receipts.map((r) => ({
    receiptId: r.id,
    tripId: r.tripId,
    uploadedAt: r.createdAt.toISO()!,
    date: isoDate(r.trip.date),
    title: r.trip.title,
    storeId: r.trip.storeId,
    storeName: r.trip.store?.name ?? null,
    notes: r.trip.notes,
  }))
}

/**
 * Set a Trip's status from its receipts and lines: `to_parse` while a
 * receipt waits, `parsed` once it has lines, `open` with nothing. A
 * `reviewed` Trip keeps its status.
 */
export async function refreshTripStatus(tripId: number, trx?: TransactionClientContract) {
  const trip = await Trip.findOrFail(tripId, { client: trx })
  if (trip.status === 'reviewed') return
  const receipts = await Receipt.query({ client: trx }).where('trip_id', tripId)
  const [{ n }] = await Purchase.query({ client: trx })
    .where('trip_id', tripId)
    .count('* as n')
    .pojo<{ n: number }>()
  const pending = receipts.some((r) => r.status === 'to_parse')
  trip.status = pending ? 'to_parse' : Number(n) ? 'parsed' : receipts.length ? 'to_parse' : 'open'
  await trip.save()
}

// ---------- lines ----------

export interface PurchaseInput {
  rawText?: string | null
  productId?: number | null
  /** Create a product for this line (when there is no productId) */
  newProduct?: ProductInput | null
  quantity?: number
  unit?: PurchaseUnit
  /** Per piece or per kg / l, before discount; derived when left out */
  unitPrice?: number | null
  /** Paid for the line, after discount */
  lineTotal: number
  /** As a positive number */
  discount?: number
  /** Repoint this text's receipt name at the chain if it means another product */
  overrideReceiptName?: boolean
}

/**
 * Save parsed receipt lines on a Trip. New products are created when asked,
 * and each line's text is learnt as a receipt name at the Trip's store
 * chain; a text that already means another product there is reported as a
 * conflict and left unchanged, unless the line asks to override it. With
 * `replace`, the lines saved before for the same receipt (or the whole Trip
 * when there is no receipt) are replaced.
 */
export async function recordPurchases(
  tripId: number,
  receiptId: number | null,
  items: PurchaseInput[],
  opts: { replace?: boolean } = {}
): Promise<{
  trip: TripView
  createdProducts: ProductView[]
  receiptNameConflicts: ReceiptNameConflict[]
}> {
  const { storeId } = await Trip.findOrFail(tripId)
  const createdProducts: ProductView[] = []
  const receiptNameConflicts: ReceiptNameConflict[] = []
  await db.transaction(async (trx) => {
    if (opts.replace) {
      const old = Purchase.query({ client: trx }).where('trip_id', tripId)
      if (receiptId !== null) old.where('receipt_id', receiptId)
      await old.delete()
    }
    for (const item of items) {
      let productId = item.productId ?? null
      if (productId !== null) {
        await Product.findOrFail(productId, { client: trx })
      } else if (item.newProduct) {
        const product = await createProduct(item.newProduct, trx)
        productId = product.id
        createdProducts.push(product)
      }
      if (productId !== null && item.rawText && storeId !== null) {
        const learnt = await learnReceiptName(
          { storeId, text: item.rawText, productId, override: item.overrideReceiptName },
          { client: trx }
        )
        if (learnt?.status === 'conflict') receiptNameConflicts.push(learnt.conflict)
      }
      const quantity = item.quantity ?? 1
      const discount = item.discount ?? 0
      await Purchase.create(
        {
          tripId,
          receiptId,
          productId,
          rawText: item.rawText ?? null,
          quantity,
          unit: item.unit ?? 'pcs',
          unitPrice: item.unitPrice ?? derivedUnitPrice(item.lineTotal, discount, quantity),
          lineTotal: item.lineTotal,
          discount,
        },
        { client: trx }
      )
    }
  })
  if (receiptId !== null) await setReceiptStatus(receiptId, 'parsed')
  else await refreshTripStatus(tripId)
  return { trip: await getTrip(tripId), createdProducts, receiptNameConflicts }
}

/** Per piece or per kg / l, before discount */
function derivedUnitPrice(lineTotal: number, discount: number, quantity: number) {
  return round((lineTotal + discount) / quantity, 4)
}

/**
 * Fix a saved line. The unit price follows a new quantity, total or
 * discount unless given. Re-linking it to a product (or correcting its
 * text) updates the receipt name at the Trip's chain, with the same
 * conflict rule as saving.
 */
export async function updatePurchase(
  id: number,
  input: Partial<PurchaseInput>
): Promise<{ purchase: PurchaseView; receiptName: ReceiptNameResult | null }> {
  const purchase = await Purchase.findOrFail(id)
  const changes = definedOnly(input)
  const override = changes.overrideReceiptName
  delete changes.newProduct
  delete changes.overrideReceiptName
  purchase.merge(changes)
  const repriced = ['quantity', 'lineTotal', 'discount'].some((k) => k in changes)
  if (repriced && !('unitPrice' in changes)) {
    purchase.unitPrice = derivedUnitPrice(purchase.lineTotal, purchase.discount, purchase.quantity)
  }
  await purchase.save()

  let receiptName: ReceiptNameResult | null = null
  const relinked = 'productId' in changes || 'rawText' in changes
  const { storeId } = await Trip.findOrFail(purchase.tripId)
  if (relinked && purchase.productId && purchase.rawText && storeId) {
    receiptName = await learnReceiptName({
      storeId,
      text: purchase.rawText,
      productId: purchase.productId,
      override,
    })
  }
  await purchase.load('product')
  return { purchase: purchaseView(purchase), receiptName }
}

export async function deletePurchase(id: number) {
  const purchase = await Purchase.findOrFail(id)
  await purchase.delete()
  await refreshTripStatus(purchase.tripId)
}

/**
 * Tick the items of the Trip's shopping list that its lines show were
 * bought: by linked product, by kind (any product of it), or by a fuzzy
 * name match (which then links the item). Returns how many were ticked.
 */
export async function checkOffShoppingList(tripId: number): Promise<number> {
  const trip = await Trip.findOrFail(tripId)
  if (!trip.shoppingListId) return 0
  const bought = await Purchase.query()
    .where('trip_id', tripId)
    .whereNotNull('product_id')
    .preload('product')
  if (!bought.length) return 0
  const items = await ListItem.query()
    .where('shopping_list_id', trip.shoppingListId)
    .where('checked', false)
  let ticked = 0
  for (const item of items) {
    if (item.kindId && bought.some((p) => p.product?.kindId === item.kindId)) {
      item.checked = true
      await item.save()
      ticked++
      continue
    }
    let productId = item.productId
    if (!productId && !item.kindId) {
      const [best] = bought
        .map((p) => ({ id: p.productId, score: similarity(item.text, p.product?.name ?? '') }))
        .sort((a, b) => b.score - a.score)
      if (best && best.score >= 0.5) productId = best.id
    }
    if (productId && bought.some((p) => p.productId === productId)) {
      item.merge({ checked: true, productId })
      await item.save()
      ticked++
    }
  }
  return ticked
}

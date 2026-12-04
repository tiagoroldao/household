import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Store from '#models/store'
import Product from '#models/product'
import ListItem from '#models/list_item'
import Purchase from '#models/purchase'
import { CANDIDATE_SCORE, hasAlias, productScore, similarity } from '#shared/matching'
import { formatSize, round } from '#shared/unit_prices'
import type { SizeUnit } from '#shared/statuses'
import type { ProductRow, ReceiptLineMatch, StoreView } from '#shared/views'
import { productView, storeView } from '#services/views'

/**
 * The catalogue: Stores and Products, with the aliases they learn from
 * receipts, fuzzy search and matching of receipt lines.
 */

// ---------- stores ----------

export interface StoreInput {
  name: string
  chain?: string | null
  location?: string | null
  aliases?: string[]
}

export async function listStores(): Promise<StoreView[]> {
  const stores = await Store.query().orderBy('name')
  return stores.map(storeView)
}

export async function getStore(id: number): Promise<StoreView> {
  return storeView(await Store.findOrFail(id))
}

export async function createStore(input: StoreInput): Promise<StoreView> {
  const store = await Store.create({
    name: input.name,
    chain: input.chain ?? null,
    location: input.location ?? null,
    aliases: input.aliases ?? [],
  })
  return storeView(store)
}

export async function updateStore(id: number, input: Partial<StoreInput>): Promise<StoreView> {
  const store = await Store.findOrFail(id)
  store.merge(definedOnly(input))
  await store.save()
  return storeView(store)
}

/** Stores matching a name as printed on a receipt header, best first */
export async function findStores(query: string): Promise<(StoreView & { score: number })[]> {
  const stores = await listStores()
  return stores
    .map((s) => ({
      ...s,
      score: round(
        Math.max(
          similarity(query, s.name),
          similarity(query, s.chain ?? ''),
          ...s.aliases.map((a) => similarity(query, a)),
          0
        )
      ),
    }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
}

// ---------- products ----------

export interface ProductInput {
  name: string
  brand?: string | null
  category?: string | null
  sizeValue?: number | null
  sizeUnit?: SizeUnit | null
  aliases?: string[]
  notes?: string | null
}

/**
 * Every product with how often and when it was last bought; with a query,
 * only those matching it, best first.
 */
export async function listProducts(query?: string): Promise<ProductRow[]> {
  const products = await Product.query()
    .select('products.*')
    .select(
      db.raw(
        '(SELECT COUNT(*) FROM purchases WHERE purchases.product_id = products.id) AS purchase_count'
      ),
      db.raw(
        `(SELECT MAX(trips.date) FROM purchases JOIN trips ON trips.id = purchases.trip_id
          WHERE purchases.product_id = products.id) AS last_bought`
      )
    )
    .orderBy('name')
  const rows: ProductRow[] = products.map((p) => ({
    ...productView(p),
    purchaseCount: Number(p.$extras.purchase_count ?? 0),
    lastBought: p.$extras.last_bought ?? null,
  }))
  if (!query?.trim()) return rows
  return rows
    .map((p) => ({ ...p, score: round(productScore(query, p)) }))
    .filter((p) => p.score > CANDIDATE_SCORE)
    .sort((a, b) => b.score! - a.score!)
}

export async function getProduct(id: number) {
  return productView(await Product.findOrFail(id))
}

export async function createProduct(input: ProductInput, trx?: TransactionClientContract) {
  const product = await Product.create(
    {
      name: input.name,
      brand: input.brand ?? null,
      category: input.category ?? null,
      sizeValue: input.sizeValue ?? null,
      sizeUnit: input.sizeUnit ?? null,
      aliases: input.aliases ?? [],
      notes: input.notes ?? null,
    },
    { client: trx }
  )
  return productView(product)
}

export async function updateProduct(id: number, input: Partial<ProductInput>) {
  const product = await Product.findOrFail(id)
  product.merge(definedOnly(input))
  await product.save()
  return productView(product)
}

/** Learn a receipt text for a product, unless it already knows it */
export async function addProductAlias(id: number, alias: string, trx?: TransactionClientContract) {
  if (!alias) return
  const product = await Product.findOrFail(id, { client: trx })
  if (hasAlias(product.aliases, alias)) return
  product.aliases = [...product.aliases, alias]
  await product.save()
}

/**
 * Merge a duplicate product into another: its purchases, list items and
 * aliases (and its name, as an alias) move over, then it is deleted.
 */
export async function mergeProducts(intoId: number, fromId: number) {
  if (intoId === fromId) throw new Error('A product cannot be merged into itself')
  await db.transaction(async (trx) => {
    const into = await Product.findOrFail(intoId, { client: trx })
    const from = await Product.findOrFail(fromId, { client: trx })
    await Purchase.query({ client: trx }).where('product_id', fromId).update({ product_id: intoId })
    await ListItem.query({ client: trx }).where('product_id', fromId).update({ product_id: intoId })
    into.aliases = [...new Set([...into.aliases, ...from.aliases, from.name])]
    await into.save()
    await from.delete()
  })
  return getProduct(intoId)
}

/**
 * For each receipt line, the product it was saved as before (preferring
 * this store) and fuzzy candidates by name and aliases.
 */
export async function matchReceiptLines(
  lines: string[],
  storeId?: number | null
): Promise<ReceiptLineMatch[]> {
  const products = await listProducts()
  const byId = new Map(products.map((p) => [p.id, p]))
  const out: ReceiptLineMatch[] = []
  for (const line of lines) {
    const known = await db
      .from('purchases')
      .join('trips', 'trips.id', 'purchases.trip_id')
      .whereNotNull('purchases.product_id')
      .whereRaw('lower(trim(purchases.raw_text)) = lower(trim(?))', [line])
      .groupBy('purchases.product_id')
      .select(
        'purchases.product_id',
        db.raw('COUNT(*) AS n'),
        db.raw('MAX(CASE WHEN trips.store_id = ? THEN 1 ELSE 0 END) AS same_store', [storeId ?? -1])
      )
      .orderBy([
        { column: 'same_store', order: 'desc' },
        { column: 'n', order: 'desc' },
      ])
      .first()
    const knownProduct = known ? byId.get(known.product_id) : undefined
    out.push({
      line,
      knownMatch: knownProduct
        ? {
            productId: knownProduct.id,
            name: knownProduct.name,
            timesSeen: Number(known.n),
            sameStore: Boolean(known.same_store),
          }
        : null,
      candidates: products
        .map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand,
          size: formatSize(p),
          score: round(productScore(line, p)),
        }))
        .filter((c) => c.score >= CANDIDATE_SCORE)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    })
  }
  return out
}

/** Drop the keys left undefined, so `merge` only changes what was given */
export function definedOnly<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<T>
}

import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import Store from '#models/store'
import Chain from '#models/chain'
import Product from '#models/product'
import ListItem from '#models/list_item'
import Purchase from '#models/purchase'
import { CANDIDATE_SCORE, normalize, productScore, similarity } from '#shared/matching'
import { formatSize, round } from '#shared/unit_prices'
import type { SizeUnit } from '#shared/statuses'
import type { ChainView, ProductRow, ReceiptLineMatch, StoreView } from '#shared/views'
import { productView, storeView } from '#services/views'
import {
  listReceiptNames,
  lookupReceiptNames,
  moveReceiptNames,
  scopeOf,
} from '#services/receipt_names'
import { listKinds } from '#services/kinds'

/**
 * The catalogue: Stores and Products, fuzzy search, and matching of receipt
 * lines (through receipt names, services/receipt_names.ts). A product's
 * aliases are search words ("latte", "milk"), not receipt texts.
 */

// ---------- stores and chains ----------

export interface StoreInput {
  name: string
  /** The chain's name: an existing chain (spaces and case ignored), or a new one */
  chain?: string | null
  location?: string | null
  aliases?: string[]
}

function storeQuery() {
  return Store.query().preload('chain').orderBy('name')
}

export async function listStores(): Promise<StoreView[]> {
  const stores = await storeQuery()
  return stores.map(storeView)
}

export async function getStore(id: number): Promise<StoreView> {
  const store = await storeQuery().where('id', id).firstOrFail()
  return storeView(store)
}

/** The chain of this name, created if new; null for no chain */
async function chainIdFor(name: string | null | undefined) {
  const trimmed = name?.trim()
  if (!trimmed) return null
  const chains = await Chain.all()
  const existing = chains.find((c) => normalize(c.name) === normalize(trimmed))
  if (existing) return existing.id
  const created = await Chain.create({ name: trimmed })
  return created.id
}

export async function createStore(input: StoreInput): Promise<StoreView> {
  const store = await Store.create({
    name: input.name,
    chainId: await chainIdFor(input.chain),
    location: input.location ?? null,
    aliases: input.aliases ?? [],
  })
  return getStore(store.id)
}

export async function updateStore(id: number, input: Partial<StoreInput>): Promise<StoreView> {
  const store = await Store.findOrFail(id)
  const { chain, ...rest } = definedOnly(input)
  store.merge(rest)
  if (chain !== undefined) store.chainId = await chainIdFor(chain)
  await store.save()
  return getStore(id)
}

export async function listChains(): Promise<ChainView[]> {
  const chains = await Chain.query().preload('stores').orderBy('name')
  return chains.map((c) => ({
    id: c.id,
    name: c.name,
    notes: c.notes,
    ownBrands: c.ownBrands,
    stores: c.stores.map((st) => ({ id: st.id, name: st.name })),
  }))
}

/** Rename a chain, or replace its notes (null clears them) or its own brands */
export async function updateChain(
  id: number,
  input: { name?: string; notes?: string | null; ownBrands?: string[] }
) {
  const chain = await Chain.findOrFail(id)
  const { ownBrands, ...rest } = definedOnly(input)
  chain.merge(rest)
  if (ownBrands !== undefined) chain.ownBrands = uniqueBrands(ownBrands)
  await chain.save()
  const chains = await listChains()
  return chains.find((c) => c.id === id)!
}

/** Trimmed, without empty names or repeats (spaces and case ignored) */
function uniqueBrands(brands: string[]) {
  const seen = new Set<string>()
  return brands
    .map((b) => b.trim())
    .filter((b) => {
      const key = normalize(b)
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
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
  /** What it is for comparisons: its kind ("Basmati rice") */
  kindId?: number | null
  aliases?: string[]
  notes?: string | null
}

/**
 * Every product with how often and when it was last bought; with a query,
 * only those matching it, best first.
 */
export async function listProducts(query?: string): Promise<ProductRow[]> {
  const products = await Product.query()
    .preload('kind')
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
  const product = await Product.query().where('id', id).preload('kind').firstOrFail()
  return productView(product)
}

export async function createProduct(input: ProductInput, trx?: TransactionClientContract) {
  const product = await Product.create(
    {
      name: input.name,
      brand: input.brand ?? null,
      category: input.category ?? null,
      sizeValue: input.sizeValue ?? null,
      sizeUnit: input.sizeUnit ?? null,
      kindId: input.kindId ?? null,
      aliases: input.aliases ?? [],
      notes: input.notes ?? null,
    },
    { client: trx }
  )
  await product.load('kind')
  return productView(product)
}

export async function updateProduct(id: number, input: Partial<ProductInput>) {
  const product = await Product.findOrFail(id)
  product.merge(definedOnly(input))
  await product.save()
  return getProduct(id)
}

/**
 * Merge a duplicate product into another: its purchases, list items,
 * receipt names and aliases (and its name, as an alias) move over, then it
 * is deleted.
 */
export async function mergeProducts(intoId: number, fromId: number) {
  if (intoId === fromId) throw new Error('A product cannot be merged into itself')
  await db.transaction(async (trx) => {
    const into = await Product.findOrFail(intoId, { client: trx })
    const from = await Product.findOrFail(fromId, { client: trx })
    await Purchase.query({ client: trx }).where('product_id', fromId).update({ product_id: intoId })
    await ListItem.query({ client: trx }).where('product_id', fromId).update({ product_id: intoId })
    await moveReceiptNames(fromId, intoId, trx)
    into.aliases = [...new Set([...into.aliases, ...from.aliases, from.name])]
    await into.save()
    await from.delete()
  })
  return getProduct(intoId)
}

/**
 * For each receipt line: what it means at the store's chain (the answer,
 * with its note, or the meanings to choose from), the same text at other chains (hints), and fuzzy product
 * candidates by name, aliases and receipt names.
 */
export async function matchReceiptLines(
  lines: string[],
  storeId?: number | null
): Promise<ReceiptLineMatch[]> {
  const products = await listProducts()
  const allKinds = await listKinds()
  const kinds = new Map(allKinds.map((k) => [k.id, k]))
  const scope = storeId ? await scopeOf(storeId) : null
  const lookup = await lookupReceiptNames(lines, scope?.scope ?? null)
  const textsByProduct = new Map<number, string[]>()
  for (const r of await listReceiptNames()) {
    textsByProduct.set(r.productId, [...(textsByProduct.get(r.productId) ?? []), r.text])
  }
  return lines.map((line) => ({
    line,
    ...lookup(line),
    candidates: products
      .map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        size: formatSize(p),
        kindName: p.kindName,
        kindBrandMatters: p.kindId ? (kinds.get(p.kindId)?.brandMatters ?? null) : null,
        score: round(
          Math.max(
            productScore(line, p),
            ...(textsByProduct.get(p.id) ?? []).map((t) => similarity(line, t))
          )
        ),
      }))
      .filter((c) => c.score >= CANDIDATE_SCORE)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5),
  }))
}

/** Drop the keys left undefined, so `merge` only changes what was given */
export function definedOnly<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<T>
}

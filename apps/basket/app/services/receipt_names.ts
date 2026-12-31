import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import ReceiptName from '#models/receipt_name'
import Store from '#models/store'
import Product from '#models/product'
import db from '@adonisjs/lucid/services/db'
import { isPatternKey, matchesPattern, normalize, patternKey } from '#shared/matching'
import type { ReceiptNameMeaning, ReceiptNameResult, ReceiptNameView } from '#shared/views'

/**
 * Receipt names: what a text printed on receipts means, per chain (or per
 * store when it has no chain), as a product and a note for what the receipt
 * doesn't say ("XXL = size 7"). Learnt when lines are saved; an existing
 * receipt name is never silently repointed to another product: that is a
 * conflict, and only an explicit override changes it (ADR 0004). A text can
 * mean several products (ambiguous), and can be a pattern (ADR 0009).
 */

type Client = { client?: TransactionClientContract }

export type ReceiptScope = { scope: string; chainId: number | null; storeId: number | null }

/** The scope a store's receipts belong to: its chain, or the store itself */
export function scopeOfStore(store: Pick<Store, 'id' | 'chainId'>): ReceiptScope {
  return store.chainId
    ? { scope: `chain:${store.chainId}`, chainId: store.chainId, storeId: null }
    : { scope: `store:${store.id}`, chainId: null, storeId: store.id }
}

export async function scopeOf(storeId: number, { client }: Client = {}) {
  return scopeOfStore(await Store.findOrFail(storeId, { client }))
}

/** `group`: every receipt name with the same text in the same scope */
function view(r: ReceiptName, group: ReceiptName[]): ReceiptNameView {
  return {
    id: r.id,
    where: whereOf(r),
    text: r.text,
    pattern: isPatternKey(r.textKey),
    productId: r.productId,
    productName: r.product.name,
    note: r.note,
    alsoMeans: group
      .filter((o) => o.id !== r.id)
      .map((o) => ({ productId: o.productId, productName: o.product.name })),
  }
}

function whereOf(r: ReceiptName) {
  return r.chain?.name ?? r.store?.name ?? `Store ${r.storeId}`
}

const sameText = (a: ReceiptName) => (b: ReceiptName) =>
  a.scope === b.scope && a.textKey === b.textKey

function query(client?: TransactionClientContract) {
  return ReceiptName.query({ client })
    .preload('product')
    .preload('chain')
    .preload('store')
    .orderBy('scope')
    .orderBy('text')
    .orderBy('id')
}

/** Receipt names at a store's chain, or of a product, or all */
export async function listReceiptNames(
  filter: { storeId?: number; productId?: number } = {}
): Promise<ReceiptNameView[]> {
  const q = query()
  if (filter.storeId) {
    const { scope } = await scopeOf(filter.storeId)
    q.where('scope', scope)
  }
  const all = await q
  return all
    .filter((r) => !filter.productId || r.productId === filter.productId)
    .map((r) => view(r, all.filter(sameText(r))))
}

/**
 * Among one scope's receipt names, those that say what a text means: the
 * exact text, else the pattern with the most literal text. Several when the
 * text is ambiguous.
 */
function namesFor(text: string, names: ReceiptName[]): ReceiptName[] {
  const key = normalize(text)
  if (!key) return []
  const exact = names.filter((r) => r.textKey === key)
  if (exact.length) return exact
  const literal = (r: ReceiptName) => r.textKey.replace(/[* ]/g, '').length
  const [best] = names
    .filter((r) => isPatternKey(r.textKey) && matchesPattern(r.textKey, key))
    .sort((a, b) => literal(b) - literal(a))
  return best ? names.filter(sameText(best)) : []
}

/**
 * For each text, what it means at this scope (when given): one receipt
 * name, or several meanings to choose from; and the same text at other
 * scopes.
 */
export async function lookupReceiptNames(texts: string[], scope: string | null) {
  const all = await query()
  const scopes = [...new Set(all.map((r) => r.scope))]
  const byText = new Map(
    texts.map((text) => {
      const found = scopes.flatMap((s) =>
        namesFor(
          text,
          all.filter((r) => r.scope === s)
        )
      )
      return [
        text,
        {
          here: found.filter((r) => r.scope === scope),
          elsewhere: found.filter((r) => r.scope !== scope),
        },
      ]
    })
  )
  const ambiguous = [...byText.values()].flatMap(({ here }) => (here.length > 1 ? here : []))
  const prices = await lastPrices(ambiguous)
  return (text: string) => {
    const { here, elsewhere } = byText.get(text)!
    return {
      receiptName: here.length === 1 ? view(here[0], here) : null,
      ambiguous:
        here.length > 1
          ? here.map((r): ReceiptNameMeaning => ({
              productId: r.productId,
              productName: r.product.name,
              note: r.note,
              lastPrice: prices.get(r.productId) ?? null,
            }))
          : [],
      elsewhere: elsewhere.map((r) => view(r, elsewhere.filter(sameText(r)))),
    }
  }
}

/** The latest price of each product where these names (of one scope) apply */
async function lastPrices(names: ReceiptName[]) {
  const prices = new Map<number, ReceiptNameMeaning['lastPrice']>()
  if (!names.length) return prices
  const [{ chainId, storeId }] = names
  const rows = await db
    .from('purchases')
    .join('trips', 'trips.id', 'purchases.trip_id')
    .join('stores', 'stores.id', 'trips.store_id')
    .whereIn(
      'purchases.product_id',
      names.map((r) => r.productId)
    )
    .where(chainId ? { 'stores.chain_id': chainId } : { 'stores.id': storeId })
    .orderBy('trips.date')
    .orderBy('purchases.id')
    .select('purchases.product_id', 'purchases.unit_price', 'purchases.unit', 'trips.date')
  // Oldest first: the latest stays
  for (const r of rows) {
    prices.set(r.product_id, { unitPrice: r.unit_price, unit: r.unit, date: r.date })
  }
  return prices
}

export interface ReceiptNameInput {
  storeId: number
  text: string
  productId: number
  /** Replaces the note; left out, the note is kept (or cleared on override) */
  note?: string | null
  /** `*` in the text stands for any words */
  pattern?: boolean
  /** Make this product the text's only meaning */
  override?: boolean
  /** Add this product to what the text can mean: it becomes ambiguous */
  alsoMeans?: boolean
}

/**
 * Record what a text means at a store's chain. A product it already means:
 * the note is updated if given. Another product: a conflict, unless
 * `override` (it replaces the others) or `alsoMeans` (it joins them).
 */
export async function setReceiptName(
  input: ReceiptNameInput,
  { client }: Client = {}
): Promise<ReceiptNameResult> {
  if (input.override && input.alsoMeans) {
    throw new Error('Pass override (the only meaning) or alsoMeans (one more), not both')
  }
  const textKey = input.pattern ? patternKey(input.text) : normalize(input.text)
  if (!textKey) {
    throw new Error(
      input.pattern
        ? 'A pattern needs a * and at least one word of three characters'
        : 'A receipt name needs some text'
    )
  }
  const scope = await scopeOf(input.storeId, { client })
  const product = await Product.findOrFail(input.productId, { client })
  const names = await query(client).where('scope', scope.scope)
  const existing = names.filter((r) => r.textKey === textKey)
  const same = existing.find((r) => r.productId === product.id)
  const result = async (
    status: 'created' | 'unchanged' | 'updated' | 'overridden',
    id: number
  ): Promise<Exclude<ReceiptNameResult, { status: 'conflict' }>> => {
    const group = await query(client).where('scope', scope.scope).where('text_key', textKey)
    return {
      status,
      receiptName: view(
        group.find((r) => r.id === id)!,
        group
      ),
    }
  }

  if (input.override && existing.some((r) => r !== same)) {
    const kept = same ?? existing[0]
    for (const r of existing) if (r !== kept) await r.delete()
    const note = same && input.note === undefined ? same.note : (input.note ?? null)
    kept.merge({ productId: product.id, text: input.text, note })
    await kept.save()
    return result('overridden', kept.id)
  }

  if (same) {
    if (input.note === undefined || input.note === same.note) return result('unchanged', same.id)
    same.note = input.note
    await same.save()
    return result('updated', same.id)
  }

  if (existing.length && !input.alsoMeans) return conflictWith(existing, input.text, product)

  const created = await ReceiptName.create(
    { ...scope, text: input.text, textKey, productId: product.id, note: input.note ?? null },
    { client }
  )
  if (!input.pattern) return result('created', created.id)

  // Exact texts learnt before would win over the pattern: it replaces them
  const covered = names.filter(
    (r) =>
      r.productId === product.id &&
      !r.note &&
      !isPatternKey(r.textKey) &&
      matchesPattern(textKey, r.textKey) &&
      names.filter(sameText(r)).length === 1
  )
  for (const r of covered) await r.delete()
  return { ...(await result('created', created.id)), replaced: covered.map((r) => r.text) }
}

function conflictWith(known: ReceiptName[], text: string, product: Product): ReceiptNameResult {
  return {
    status: 'conflict',
    conflict: {
      text,
      where: whereOf(known[0]),
      knownAs: { text: known[0].text, pattern: isPatternKey(known[0].textKey) },
      current: known.map((r) => ({
        productId: r.productId,
        productName: r.product.name,
        note: r.note,
      })),
      proposed: { productId: product.id, productName: product.name },
    },
  }
}

/**
 * Learn from a receipt line linked to a product. A text already known,
 * exactly or by a pattern, is not recorded again: the product is one of its
 * meanings, or it is a conflict, unless `override`.
 */
export async function learnReceiptName(
  input: Pick<ReceiptNameInput, 'storeId' | 'text' | 'productId' | 'override'>,
  { client }: Client = {}
): Promise<ReceiptNameResult | null> {
  // Nothing to recognise it by the next time
  if (!normalize(input.text)) return null
  const { scope } = await scopeOf(input.storeId, { client })
  const known = namesFor(input.text, await query(client).where('scope', scope))
  const same = known.find((r) => r.productId === input.productId)
  if (same) return { status: 'unchanged', receiptName: view(same, known) }
  if (!known.length) return setReceiptName(input, { client })
  const product = await Product.findOrFail(input.productId, { client })
  if (!input.override) return conflictWith(known, input.text, product)
  const pattern = isPatternKey(known[0].textKey)
  return setReceiptName(
    { ...input, text: pattern ? known[0].text : input.text, pattern },
    { client }
  )
}

/** The meanings an unlinked line's text has at a store's chain, when several */
export async function ambiguousMeanings(texts: string[], storeId: number) {
  const { scope } = await scopeOf(storeId)
  const lookup = await lookupReceiptNames(texts, scope)
  return (text: string) => lookup(text).ambiguous
}

export async function deleteReceiptName(id: number) {
  const receiptName = await ReceiptName.findOrFail(id)
  await receiptName.delete()
}

/**
 * Move a merged product's receipt names to the product it was merged into;
 * where both had the same text in the same scope, the kept product's stays.
 */
export async function moveReceiptNames(
  fromId: number,
  intoId: number,
  client: TransactionClientContract
) {
  const into = await ReceiptName.query({ client }).where('product_id', intoId)
  const taken = new Set(into.map((r) => `${r.scope}|${r.textKey}`))
  const from = await ReceiptName.query({ client }).where('product_id', fromId)
  for (const r of from) {
    if (taken.has(`${r.scope}|${r.textKey}`)) await r.delete()
    else {
      r.productId = intoId
      await r.save()
    }
  }
}

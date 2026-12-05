import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import ReceiptName from '#models/receipt_name'
import Store from '#models/store'
import Product from '#models/product'
import { normalize } from '#shared/matching'
import type { ReceiptNameResult, ReceiptNameView } from '#shared/views'

/**
 * Receipt names: what a text printed on receipts means, per chain (or per
 * store when it has no chain), as a product and a note for what the receipt
 * doesn't say ("XXL = size 7"). Learnt when lines are saved; an existing
 * receipt name is never silently repointed to another product: that is a
 * conflict, and only an explicit override changes it (ADR 0004).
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

function view(r: ReceiptName): ReceiptNameView {
  return {
    id: r.id,
    where: r.chain?.name ?? r.store?.name ?? `Store ${r.storeId}`,
    text: r.text,
    productId: r.productId,
    productName: r.product.name,
    note: r.note,
  }
}

function query(client?: TransactionClientContract) {
  return ReceiptName.query({ client })
    .preload('product')
    .preload('chain')
    .preload('store')
    .orderBy('scope')
    .orderBy('text')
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
  if (filter.productId) q.where('product_id', filter.productId)
  const receiptNames = await q
  return receiptNames.map(view)
}

/**
 * For each text, the receipt name at this scope (when given) and the same
 * text at other scopes.
 */
export async function lookupReceiptNames(texts: string[], scope: string | null) {
  const keys = [...new Set(texts.map(normalize).filter(Boolean))]
  const found = keys.length ? await query().whereIn('text_key', keys) : []
  return (text: string) => {
    const key = normalize(text)
    const same = found.filter((r) => r.textKey === key)
    const here = same.find((r) => r.scope === scope)
    return {
      receiptName: here ? view(here) : null,
      elsewhere: same.filter((r) => r !== here).map(view),
    }
  }
}

export interface ReceiptNameInput {
  storeId: number
  text: string
  productId: number
  /** Replaces the note; left out, the note is kept (or cleared on override) */
  note?: string | null
  /** Repoint a receipt name that means another product */
  override?: boolean
}

/**
 * Record what a text means at a store's chain. Same product: the note is
 * updated if given. Another product: a conflict, unless `override`.
 */
export async function setReceiptName(
  input: ReceiptNameInput,
  { client }: Client = {}
): Promise<ReceiptNameResult> {
  const textKey = normalize(input.text)
  if (!textKey) throw new Error('A receipt name needs some text')
  const scope = await scopeOf(input.storeId, { client })
  const product = await Product.findOrFail(input.productId, { client })
  const existing = await ReceiptName.query({ client })
    .where('scope', scope.scope)
    .where('text_key', textKey)
    .preload('product')
    .preload('chain')
    .preload('store')
    .first()

  if (!existing) {
    const created = await ReceiptName.create(
      { ...scope, text: input.text, textKey, productId: product.id, note: input.note ?? null },
      { client }
    )
    await created.load('product')
    await created.load('chain')
    await created.load('store')
    return { status: 'created', receiptName: view(created) }
  }

  if (existing.productId === product.id) {
    if (input.note === undefined || input.note === existing.note) {
      return { status: 'unchanged', receiptName: view(existing) }
    }
    existing.note = input.note
    await existing.save()
    return { status: 'updated', receiptName: view(existing) }
  }

  if (!input.override) {
    return {
      status: 'conflict',
      conflict: {
        text: input.text,
        where: view(existing).where,
        current: {
          productId: existing.productId,
          productName: existing.product.name,
          note: existing.note,
        },
        proposed: { productId: product.id, productName: product.name },
      },
    }
  }

  existing.merge({ productId: product.id, text: input.text, note: input.note ?? null })
  await existing.save()
  await existing.load('product')
  return { status: 'overridden', receiptName: view(existing) }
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

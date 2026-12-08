import db from '@adonisjs/lucid/services/db'
import Kind from '#models/kind'
import KindMerge from '#models/kind_merge'
import Product from '#models/product'
import ListItem from '#models/list_item'
import { uriFor } from '#services/views'
import { CANDIDATE_SCORE, similarity } from '#shared/matching'
import { round, type PriceBasis } from '#shared/unit_prices'
import type { KindMergeView, KindView } from '#shared/views'

/**
 * Kinds: what the household shops for ("Basmati rice"), grouping the
 * products that are interchangeable for it, compared per kg, litre or
 * piece (docs/adr/0006-kinds.md). Their prices: services/prices.ts.
 */

export interface KindInput {
  name: string
  basis: PriceBasis
  brandMatters?: boolean | null
  notes?: string | null
}

function kindView(k: Kind): KindView {
  return {
    id: k.id,
    uri: uriFor('kind', k.id),
    name: k.name,
    basis: k.basis,
    // SQLite stores booleans as 0 / 1
    brandMatters: k.brandMatters === null ? null : Boolean(k.brandMatters),
    notes: k.notes,
    productCount: Number(k.$extras.product_count ?? 0),
  }
}

/** Every kind, by name; with a query, those matching it, best first */
export async function listKinds(query?: string): Promise<KindView[]> {
  const kinds = await Kind.query()
    .select('kinds.*')
    .select(
      db.raw('(SELECT COUNT(*) FROM products WHERE products.kind_id = kinds.id) AS product_count')
    )
    .orderBy('name')
  const views = kinds.map(kindView)
  if (!query?.trim()) return views
  return views
    .map((k) => ({ ...k, score: round(similarity(query, k.name)) }))
    .filter((k) => k.score >= CANDIDATE_SCORE)
    .sort((a, b) => b.score - a.score)
}

export async function getKind(id: number): Promise<KindView> {
  const kinds = await listKinds()
  const kind = kinds.find((k) => k.id === id)
  if (!kind) throw new Error(`Kind ${id} not found`)
  return kind
}

export async function createKind(input: KindInput): Promise<KindView> {
  const kind = await Kind.create({
    name: input.name,
    basis: input.basis,
    brandMatters: input.brandMatters ?? null,
    notes: input.notes ?? null,
  })
  return getKind(kind.id)
}

/** Rename a kind, change its basis or brand rule, or replace its notes (null clears them) */
export async function updateKind(id: number, input: Partial<KindInput>): Promise<KindView> {
  const kind = await Kind.findOrFail(id)
  if (input.name !== undefined) kind.name = input.name
  if (input.basis !== undefined) kind.basis = input.basis
  if (input.brandMatters !== undefined) kind.brandMatters = input.brandMatters
  if (input.notes !== undefined) kind.notes = input.notes
  await kind.save()
  return getKind(id)
}

/** SQLite stores booleans as 0 / 1 */
const asBoolean = (value: boolean | number | null) => (value === null ? null : Boolean(value))

function mergeView(m: KindMerge): KindMergeView {
  return {
    id: m.id,
    intoKindId: m.intoKindId,
    name: m.name,
    basis: m.basis,
    brandMatters: asBoolean(m.brandMatters),
    notes: m.notes,
    productCount: m.productIds.length,
    listItemCount: m.listItemIds.length,
    mergedAt: m.createdAt.toISO()!,
  }
}

/** Notes of two kinds as one text: each once, the kept kind's first */
function joinNotes(a: string | null, b: string | null) {
  const parts = [a, b].map((n) => n?.trim()).filter((n): n is string => Boolean(n))
  return parts.length ? [...new Set(parts)].join('\n\n') : null
}

/**
 * Merge a duplicate kind into another (docs/adr/0008-merging-kinds.md): its
 * products and list items move over, the kept kind takes its brand rule
 * when it has none and its notes, and it is deleted. Recorded, so
 * unmergeKind can undo it. Kinds of different bases can't merge.
 */
export async function mergeKinds(intoId: number, fromId: number): Promise<KindView> {
  if (intoId === fromId) throw new Error('A kind cannot be merged into itself')
  await db.transaction(async (trx) => {
    const into = await Kind.findOrFail(intoId, { client: trx })
    const from = await Kind.findOrFail(fromId, { client: trx })
    if (into.basis !== from.basis) {
      throw new Error(
        `${from.name} is compared per ${from.basis} and ${into.name} per ${into.basis}: change one's basis first`
      )
    }
    const products = await Product.query({ client: trx }).where('kind_id', fromId).select('id')
    const items = await ListItem.query({ client: trx }).where('kind_id', fromId).select('id')
    const before = { brandMatters: asBoolean(into.brandMatters), notes: into.notes }
    const after = {
      brandMatters: before.brandMatters ?? asBoolean(from.brandMatters),
      notes: joinNotes(into.notes, from.notes),
    }
    await KindMerge.create(
      {
        intoKindId: intoId,
        mergedKindId: from.id,
        name: from.name,
        basis: from.basis,
        brandMatters: asBoolean(from.brandMatters),
        notes: from.notes,
        productIds: products.map((p) => p.id),
        listItemIds: items.map((i) => i.id),
        intoBefore: before,
        intoAfter: after,
      },
      { client: trx }
    )
    await Product.query({ client: trx }).where('kind_id', fromId).update({ kind_id: intoId })
    await ListItem.query({ client: trx }).where('kind_id', fromId).update({ kind_id: intoId })
    into.merge(after)
    await into.save()
    await from.delete()
  })
  return getKind(intoId)
}

/** The kinds merged into this one, latest first */
export async function listKindMerges(intoId: number): Promise<KindMergeView[]> {
  const merges = await KindMerge.query()
    .where('into_kind_id', intoId)
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
  return merges.map(mergeView)
}

/**
 * Undo a merge: the merged kind is created again (with a new id), with
 * the products and list items it had that are still in the kept kind;
 * the kept kind's brand rule and notes go back to what they were, unless
 * they changed since.
 */
export async function unmergeKind(mergeId: number): Promise<KindView> {
  const id = await db.transaction(async (trx) => {
    const merge = await KindMerge.findOrFail(mergeId, { client: trx })
    const into = await Kind.findOrFail(merge.intoKindId, { client: trx })
    const kind = await Kind.create(
      {
        name: merge.name,
        basis: merge.basis,
        brandMatters: merge.brandMatters,
        notes: merge.notes,
      },
      { client: trx }
    )
    await Product.query({ client: trx })
      .whereIn('id', merge.productIds)
      .where('kind_id', into.id)
      .update({ kind_id: kind.id })
    await ListItem.query({ client: trx })
      .whereIn('id', merge.listItemIds)
      .where('kind_id', into.id)
      .update({ kind_id: kind.id })
    if (asBoolean(into.brandMatters) === merge.intoAfter.brandMatters) {
      into.brandMatters = merge.intoBefore.brandMatters
    }
    if (into.notes === merge.intoAfter.notes) into.notes = merge.intoBefore.notes
    await into.save()
    await merge.delete()
    return kind.id
  })
  return getKind(id)
}

/** Delete a kind; its products and list items are left without one */
export async function deleteKind(id: number) {
  const kind = await Kind.findOrFail(id)
  await kind.delete()
}

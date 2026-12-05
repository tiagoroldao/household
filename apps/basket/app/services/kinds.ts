import db from '@adonisjs/lucid/services/db'
import Kind from '#models/kind'
import { uriFor } from '#services/views'
import { CANDIDATE_SCORE, similarity } from '#shared/matching'
import { round, type PriceBasis } from '#shared/unit_prices'
import type { KindView } from '#shared/views'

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

/** Delete a kind; its products and list items are left without one */
export async function deleteKind(id: number) {
  const kind = await Kind.findOrFail(id)
  await kind.delete()
}

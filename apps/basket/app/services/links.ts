import type { Actor, LinkSummary } from '@household/kit'
import env from '#start/env'
import { getTrip } from '#services/trips'
import { getProduct } from '#services/catalogue'
import { getKind } from '#services/kinds'
import { getShoppingList } from '#services/shopping_lists'

/**
 * Basket's records as link summaries (docs/standards/household-app.md,
 * section 4), for other apps and the hub. Every member sees all of
 * Basket, so the actor doesn't narrow anything.
 */

const page = (path: string) => `${env.get('APP_URL')}${path}`
const money = (amount: number | null, currency: string) =>
  amount === null ? null : `${currency === 'EUR' ? '€' : `${currency} `}${amount.toFixed(2)}`

/** Null for a missing record, as the standard asks, rather than an error */
async function orNull<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch {
    return null
  }
}

export async function summarizeTrip(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const trip = await orNull(() => getTrip(Number(id)))
  if (!trip) return null
  const total = money(trip.totalAmount ?? trip.itemsTotal, trip.currency)
  return {
    uri: trip.uri,
    type: 'trip',
    title: trip.title ?? `Shopping${trip.storeName ? ` at ${trip.storeName}` : ''}`,
    summary: [`${trip.purchases.length} lines`, total].filter(Boolean).join(', '),
    date: trip.date,
    people: [],
    url: page(`/trips/${trip.id}`),
  }
}

export async function summarizeProduct(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const product = await orNull(() => getProduct(Number(id)))
  if (!product) return null
  return {
    uri: product.uri,
    type: 'product',
    title: [product.name, product.brand].filter(Boolean).join(' · '),
    summary: product.kindName ? `Kind: ${product.kindName}` : null,
    url: page(`/products/${product.id}`),
  }
}

export async function summarizeKind(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const kind = await orNull(() => getKind(Number(id)))
  if (!kind) return null
  return {
    uri: kind.uri,
    type: 'kind',
    title: kind.name,
    summary: `${kind.productCount} products, compared per ${kind.basis}`,
    url: page(`/kinds/${kind.id}`),
  }
}

export async function summarizeList(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const list = await orNull(() => getShoppingList(Number(id)))
  if (!list) return null
  const open = list.items.filter((i) => !i.checked).length
  return {
    uri: list.uri,
    type: 'list',
    title: list.name,
    summary: `${open} of ${list.items.length} to buy${list.archived ? ', archived' : ''}`,
    url: page(`/lists/${list.id}`),
  }
}

import type { DateTime } from 'luxon'
import { linkFor } from '@household/kit'
import env from '#start/env'
import type Store from '#models/store'
import type Product from '#models/product'
import type ListItem from '#models/list_item'
import type Receipt from '#models/receipt'
import type Purchase from '#models/purchase'
import type { ListItemView, ProductView, PurchaseView, ReceiptView, StoreView } from '#shared/views'

/**
 * Models to the plain shapes of `shared/views.ts`. Relations used here
 * (a line's product, a store's chain, a product's kind) must be preloaded
 * by the caller.
 */

export const isoDate = (d: DateTime) => d.toISODate()!

/** A record's household link: hh://basket/<type>/<id> (docs/standards/household-app.md) */
export const uriFor = (type: 'trip' | 'product' | 'kind' | 'list', id: number) =>
  linkFor(env.get('HOUSEHOLD_APP_ID'), type, id)
export const isoDateTime = (d: DateTime | null) => (d ? d.toISO() : null)

export function storeView(s: Store): StoreView {
  return {
    id: s.id,
    name: s.name,
    chainId: s.chainId,
    chain: s.chain?.name ?? null,
    chainNotes: s.chain?.notes ?? null,
    chainOwnBrands: s.chain?.ownBrands ?? [],
    location: s.location,
    aliases: s.aliases,
  }
}

export function productView(p: Product): ProductView {
  return {
    id: p.id,
    uri: uriFor('product', p.id),
    name: p.name,
    brand: p.brand,
    category: p.category,
    sizeValue: p.sizeValue,
    sizeUnit: p.sizeUnit,
    kindId: p.kindId,
    kindName: p.kind?.name ?? null,
    aliases: p.aliases,
    notes: p.notes,
  }
}

export function listItemView(i: ListItem): ListItemView {
  return {
    id: i.id,
    shoppingListId: i.shoppingListId,
    productId: i.productId,
    productName: i.product?.name ?? null,
    productBrand: i.product?.brand ?? null,
    kindId: i.kindId,
    kindName: i.kind?.name ?? null,
    text: i.text,
    quantity: i.quantity,
    note: i.note,
    checked: Boolean(i.checked),
  }
}

export function receiptView(r: Receipt): ReceiptView {
  return {
    id: r.id,
    tripId: r.tripId,
    status: r.status,
    parseNotes: r.parseNotes,
    uploadedAt: r.createdAt.toISO()!,
  }
}

export function purchaseView(p: Purchase): PurchaseView {
  return {
    id: p.id,
    tripId: p.tripId,
    receiptId: p.receiptId,
    productId: p.productId,
    productName: p.product?.name ?? null,
    productBrand: p.product?.brand ?? null,
    rawText: p.rawText,
    quantity: p.quantity,
    unit: p.unit,
    unitPrice: p.unitPrice,
    lineTotal: p.lineTotal,
    discount: p.discount,
  }
}

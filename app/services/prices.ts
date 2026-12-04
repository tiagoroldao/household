import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Product from '#models/product'
import { normalizedPrice, pctChange, round } from '#shared/unit_prices'
import type {
  ListStoreComparison,
  PriceChange,
  PriceObservation,
  ProductPrices,
  SpendingSummary,
  StoreComparison,
  StoreEstimate,
  StorePrice,
  TripPriceReport,
  TripReportLine,
} from '#shared/views'
import { productView } from '#services/views'
import { getTrip } from '#services/trips'
import { getShoppingList } from '#services/shopping_lists'

/**
 * Price analysis over the saved receipt lines: prices normalised per kg,
 * litre or piece (shared/unit_prices.ts), compared across time and stores.
 * Prices are the latest observed on receipts, never live prices.
 */

/** Every purchase of a product, oldest first, with its normalised price */
export async function observations(productId: number): Promise<PriceObservation[]> {
  const product = await Product.findOrFail(productId)
  const rows = await db
    .from('purchases')
    .join('trips', 'trips.id', 'purchases.trip_id')
    .leftJoin('stores', 'stores.id', 'trips.store_id')
    .where('purchases.product_id', productId)
    .orderBy('trips.date')
    .orderBy('purchases.id')
    .select(
      'purchases.id as purchase_id',
      'purchases.quantity',
      'purchases.unit',
      'purchases.unit_price',
      'purchases.line_total',
      'purchases.discount',
      'purchases.raw_text',
      'trips.id as trip_id',
      'trips.date',
      'trips.store_id',
      'stores.name as store_name'
    )
  return rows.map((r) => {
    const n = normalizedPrice(
      { unit: r.unit, quantity: r.quantity, lineTotal: r.line_total },
      product
    )
    return {
      purchaseId: r.purchase_id,
      tripId: r.trip_id,
      date: r.date,
      storeId: r.store_id,
      storeName: r.store_name,
      quantity: r.quantity,
      unit: r.unit,
      unitPrice: r.unit_price,
      lineTotal: r.line_total,
      discount: r.discount,
      rawText: r.raw_text,
      normalizedPrice: n.value,
      per: n.per,
      onPromo: r.discount > 0,
    }
  })
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>()
  for (const item of items) out.set(key(item), [...(out.get(key(item)) ?? []), item])
  return out
}

/** A product's prices per store (latest, range) and its whole history */
export async function productPrices(productId: number): Promise<ProductPrices> {
  const product = productView(await Product.findOrFail(productId))
  const history = await observations(productId)
  const stores: StorePrice[] = [...groupBy(history, (o) => o.storeId).values()]
    .map((list) => {
      const last = list[list.length - 1]
      const prices = list.map((o) => o.normalizedPrice)
      return {
        storeId: last.storeId,
        storeName: last.storeName ?? 'Unknown store',
        lastPrice: last.unitPrice,
        lastNormalized: last.normalizedPrice,
        per: last.per,
        lastDate: last.date,
        lastOnPromo: last.onPromo,
        min: Math.min(...prices),
        max: Math.max(...prices),
        observations: list.length,
      }
    })
    .sort((a, b) => a.lastNormalized - b.lastNormalized)
  return { product, cheapestStore: stores[0] ?? null, stores, history }
}

/**
 * For each line of a Trip: the change since the last purchase at the same
 * store, and the best price seen at another store in the previous
 * `withinDays` days; plus what buying elsewhere could have saved.
 */
export async function tripPriceReport(tripId: number, withinDays = 120): Promise<TripPriceReport> {
  const trip = await getTrip(tripId)
  const cutoff = DateTime.fromISO(trip.date).minus({ days: withinDays }).toISODate()!
  const lines: TripReportLine[] = []
  for (const p of trip.purchases) {
    if (p.productId === null) continue
    const obs = await observations(p.productId)
    const me = obs.find((o) => o.purchaseId === p.id)!
    const previousSameStore = obs
      .filter(
        (o) =>
          o.storeId === trip.storeId &&
          (o.date < trip.date || (o.date === trip.date && o.purchaseId < p.id))
      )
      .pop()
    const latestElsewhere = new Map<number, PriceObservation>()
    for (const o of obs) {
      if (
        o.storeId !== null &&
        o.storeId !== trip.storeId &&
        o.date >= cutoff &&
        o.date <= trip.date
      ) {
        latestElsewhere.set(o.storeId, o)
      }
    }
    const [best] = [...latestElsewhere.values()].sort(
      (a, b) => a.normalizedPrice - b.normalizedPrice
    )
    lines.push({
      purchaseId: p.id,
      productId: p.productId,
      product: p.productName ?? '',
      paid: p.lineTotal,
      unitPrice: p.unitPrice,
      normalizedPrice: me.normalizedPrice,
      per: me.per,
      onPromo: me.onPromo,
      previousSameStore: previousSameStore
        ? {
            date: previousSameStore.date,
            unitPrice: previousSameStore.unitPrice,
            changePct: pctChange(me.normalizedPrice, previousSameStore.normalizedPrice),
          }
        : null,
      bestElsewhere: best
        ? {
            store: best.storeName ?? 'Unknown store',
            date: best.date,
            normalizedPrice: best.normalizedPrice,
            diffPct: pctChange(me.normalizedPrice, best.normalizedPrice),
          }
        : null,
    })
  }
  const potentialSaving = lines.reduce((sum, l) => {
    if (!l.bestElsewhere || l.bestElsewhere.diffPct <= 0) return sum
    return sum + l.paid * (1 - 1 / (1 + l.bestElsewhere.diffPct / 100))
  }, 0)
  return {
    trip: {
      id: trip.id,
      date: trip.date,
      store: trip.storeName,
      total: trip.totalAmount ?? trip.itemsTotal,
    },
    lines,
    priceRises: lines.filter((l) => (l.previousSameStore?.changePct ?? 0) > 0),
    cheaperElsewhere: lines.filter((l) => (l.bestElsewhere?.diffPct ?? 0) > 0),
    potentialSaving: round(potentialSaving),
    unmatchedLines: trip.purchases.filter((p) => p.productId === null).map((p) => p.rawText),
  }
}

/**
 * Products whose latest price at a store, in the last `days` days, differs
 * by at least `minPct` from the previous one there; largest rise first.
 */
export async function recentPriceChanges(
  days = 60,
  minPct = 1,
  today: DateTime = DateTime.now()
): Promise<PriceChange[]> {
  const since = today.minus({ days }).toISODate()!
  const recent = await db
    .from('purchases')
    .join('trips', 'trips.id', 'purchases.trip_id')
    .whereNotNull('purchases.product_id')
    .where('trips.date', '>=', since)
    .distinct('purchases.product_id')
  const ids: number[] = recent.map((r) => r.product_id)
  const out: PriceChange[] = []
  for (const id of ids) {
    const product = await Product.findOrFail(id)
    const all = await observations(id)
    const obs = all.filter((o) => o.storeId !== null)
    for (const list of groupBy(obs, (o) => o.storeId).values()) {
      if (list.length < 2) continue
      const [prev, last] = list.slice(-2)
      if (last.date < since || !prev.normalizedPrice) continue
      const changePct = pctChange(last.normalizedPrice, prev.normalizedPrice)
      if (Math.abs(changePct) < minPct) continue
      out.push({
        productId: id,
        product: product.name,
        store: last.storeName,
        from: prev.normalizedPrice,
        to: last.normalizedPrice,
        per: last.per,
        fromDate: prev.date,
        toDate: last.date,
        changePct,
        promoInvolved: prev.onPromo || last.onPromo,
      })
    }
  }
  return out.sort((a, b) => b.changePct - a.changePct)
}

/**
 * What a set of products would cost at each store, from the latest known
 * prices, and the cheapest split across stores.
 */
export async function compareStoresForProducts(
  productIds: number[],
  quantities: Record<number, number> = {}
): Promise<StoreComparison> {
  const totals = new Map<number, StoreEstimate>()
  const productsWithoutPrices: StoreComparison['productsWithoutPrices'] = []
  const splitPlan: StoreComparison['splitPlan'] = { total: 0, byStore: {} }
  for (const id of productIds) {
    const prices = await productPrices(id)
    if (!prices.stores.length) {
      productsWithoutPrices.push({ productId: id, product: prices.product.name })
      continue
    }
    const qty = quantities[id] ?? 1
    for (const st of prices.stores) {
      if (st.storeId === null) continue
      const estimate = totals.get(st.storeId) ?? {
        storeId: st.storeId,
        store: st.storeName,
        total: 0,
        covered: 0,
        coverage: '',
        items: [],
      }
      estimate.total += (st.lastPrice ?? 0) * qty
      estimate.covered++
      estimate.items.push({
        product: prices.product.name,
        price: st.lastPrice,
        date: st.lastDate,
        cheapest: prices.cheapestStore?.storeId === st.storeId,
      })
      totals.set(st.storeId, estimate)
    }
    if (prices.cheapestStore) {
      const store = prices.cheapestStore.storeName
      splitPlan.byStore[store] = [
        ...(splitPlan.byStore[store] ?? []),
        { product: prices.product.name, price: prices.cheapestStore.lastPrice },
      ]
      splitPlan.total += (prices.cheapestStore.lastPrice ?? 0) * qty
    }
  }
  const stores = [...totals.values()]
    .map((t) => ({ ...t, total: round(t.total), coverage: `${t.covered}/${productIds.length}` }))
    .sort((a, b) => b.covered - a.covered || a.total - b.total)
  return {
    stores,
    productsWithoutPrices,
    splitPlan: { ...splitPlan, total: round(splitPlan.total) },
    note: 'Prices are the latest observed per store (per package or piece), not live prices. Coverage shows how many products have a known price at that store.',
  }
}

/** compareStoresForProducts for the items of a list still to buy */
export async function compareStoresForList(listId: number): Promise<ListStoreComparison> {
  const list = await getShoppingList(listId)
  const items = list.items.filter((i) => !i.checked)
  const quantities: Record<number, number> = {}
  for (const i of items) if (i.productId && i.quantity) quantities[i.productId] = i.quantity
  const ids = [...new Set(items.flatMap((i) => (i.productId ? [i.productId] : [])))]
  return {
    list: { id: list.id, name: list.name },
    ...(await compareStoresForProducts(ids, quantities)),
    itemsNotLinkedToProducts: items.filter((i) => !i.productId).map((i) => i.text),
  }
}

/** Spending by store, category and month between two days (inclusive) */
export async function spendingSummary(
  from?: string | null,
  to?: string | null
): Promise<SpendingSummary> {
  const range: [string, string] = [from ?? '0000-01-01', to ?? '9999-12-31']
  const base = () =>
    db
      .from('purchases')
      .join('trips', 'trips.id', 'purchases.trip_id')
      .whereBetween('trips.date', range)
  const byStore = await base()
    .leftJoin('stores', 'stores.id', 'trips.store_id')
    .select(db.raw("COALESCE(stores.name, 'Unknown') AS store"))
    .countDistinct('trips.id as trips')
    .sum('purchases.line_total as spent')
    .groupBy('store')
    .orderBy('spent', 'desc')
  const byCategory = await base()
    .leftJoin('products', 'products.id', 'purchases.product_id')
    .select(db.raw("COALESCE(products.category, 'Uncategorized') AS category"))
    .sum('purchases.line_total as spent')
    .groupBy('category')
    .orderBy('spent', 'desc')
  const byMonth = await base()
    .select(db.raw('substr(trips.date, 1, 7) AS month'))
    .sum('purchases.line_total as spent')
    .groupBy('month')
    .orderBy('month')
  return {
    from: from ?? null,
    to: to ?? null,
    byStore: byStore.map((r) => ({
      store: r.store,
      trips: Number(r.trips),
      spent: round(r.spent),
    })),
    byCategory: byCategory.map((r) => ({ category: r.category, spent: round(r.spent) })),
    byMonth: byMonth.map((r) => ({ month: r.month, spent: round(r.spent) })),
  }
}

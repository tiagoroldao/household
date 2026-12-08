import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import Product from '#models/product'
import Chain from '#models/chain'
import { CHEAPEST_WINDOW_DAYS, normalizedPrice, pctChange, round } from '#shared/unit_prices'
import {
  comparesWith,
  comparisonFor,
  isOwnBrandAt,
  ownBrandsOf,
  type OwnBrands,
} from '#shared/comparisons'
import type {
  KindPrice,
  KindPrices,
  KindStorePrice,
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
import { getProduct } from '#services/catalogue'
import { getKind } from '#services/kinds'
import { getTrip } from '#services/trips'
import { getShoppingList } from '#services/shopping_lists'

/**
 * Price analysis over the saved receipt lines: prices normalised per kg,
 * litre or piece (shared/unit_prices.ts), compared across time and stores.
 * Prices are the latest observed on receipts, never live prices.
 */

type ObservationQuery = ReturnType<typeof db.from>

/** A purchase with what comparisons need: its product's brand, its store's chain */
type Observation = PriceObservation & { brand: string | null; chainId: number | null }

/** Each chain's own brands (shared/comparisons.ts) */
async function ownBrands(): Promise<OwnBrands> {
  return ownBrandsOf(await Chain.all())
}

/** Purchases matching `where`, oldest first, with their normalised price */
async function observationsWhere(where: (q: ObservationQuery) => void): Promise<Observation[]> {
  const query = db
    .from('purchases')
    .join('trips', 'trips.id', 'purchases.trip_id')
    .join('products', 'products.id', 'purchases.product_id')
    .leftJoin('stores', 'stores.id', 'trips.store_id')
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
      'products.id as product_id',
      'products.name as product_name',
      'products.brand',
      'products.size_value',
      'products.size_unit',
      'trips.id as trip_id',
      'trips.date',
      'trips.store_id',
      'stores.name as store_name',
      'stores.chain_id'
    )
  where(query)
  const rows = await query
  return rows.map((r) => {
    const n = normalizedPrice(
      { unit: r.unit, quantity: r.quantity, lineTotal: r.line_total },
      { sizeValue: r.size_value, sizeUnit: r.size_unit }
    )
    return {
      purchaseId: r.purchase_id,
      productId: r.product_id,
      product: r.product_name,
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
      brand: r.brand,
      chainId: r.chain_id,
    }
  })
}

/** Every purchase of a product, oldest first, with its normalised price */
export async function observations(productId: number): Promise<Observation[]> {
  await Product.findOrFail(productId)
  return observationsWhere((q) => q.where('purchases.product_id', productId))
}

/** Every purchase of a kind's products on the kind's basis, oldest first */
async function kindObservations(kind: { id: number; basis: string }) {
  const all = await observationsWhere((q) => q.where('products.kind_id', kind.id))
  return all.filter((o) => o.per === kind.basis)
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>()
  for (const item of items) out.set(key(item), [...(out.get(key(item)) ?? []), item])
  return out
}

function cheapestOf<T extends { normalizedPrice: number }>(items: T[]): T | undefined {
  return [...items].sort((a, b) => a.normalizedPrice - b.normalizedPrice)[0]
}

/** A product's prices per store (latest, range) and its whole history */
export async function productPrices(productId: number): Promise<ProductPrices> {
  const product = await getProduct(productId)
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
 * A kind's prices at each store: the usual (latest) purchase there, the
 * cheapest in the last CHEAPEST_WINDOW_DAYS, and the cheapest of the
 * chain's own brands in that window, on the kind's basis.
 */
export async function kindPrices(
  kindId: number,
  today: DateTime = DateTime.now()
): Promise<KindPrices> {
  const kind = await getKind(kindId)
  const all = await kindObservations(kind)
  const obs = all.filter((o) => o.storeId !== null)
  const own = await ownBrands()
  const isOwn = (o: Observation) => isOwnBrandAt(o.brand, o.chainId, own)
  const products = await Product.query().where('kind_id', kindId).orderBy('name').orderBy('brand')
  const since = today.minus({ days: CHEAPEST_WINDOW_DAYS }).toISODate()!
  const until = today.toISODate()!
  const price = (o: Observation): KindPrice => ({
    productId: o.productId,
    product: o.product,
    brand: o.brand,
    normalizedPrice: o.normalizedPrice,
    unitPrice: o.unitPrice,
    date: o.date,
    onPromo: o.onPromo,
    ownBrand: isOwn(o),
  })
  const stores: KindStorePrice[] = [...groupBy(obs, (o) => o.storeId!).values()]
    .map((list) => {
      const recent = list.filter((o) => o.date >= since && o.date <= until)
      const cheapest = cheapestOf(recent)
      const ownBrand = cheapestOf(recent.filter(isOwn))
      return {
        storeId: list[0].storeId!,
        storeName: list[0].storeName ?? 'Unknown store',
        usual: price(list[list.length - 1]),
        cheapest: cheapest ? price(cheapest) : null,
        ownBrand: ownBrand ? price(ownBrand) : null,
      }
    })
    .sort(
      (a, b) =>
        (a.cheapest?.normalizedPrice ?? Infinity) - (b.cheapest?.normalizedPrice ?? Infinity)
    )
  const comparable = new Set(obs.map((o) => o.productId))
  return {
    kind,
    windowDays: CHEAPEST_WINDOW_DAYS,
    stores,
    cheapestStore: stores[0]?.cheapest ? stores[0] : null,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      sizeValue: p.sizeValue,
      sizeUnit: p.sizeUnit,
      comparable:
        comparable.has(p.id) ||
        normalizedPrice({ unit: 'pcs', quantity: 1, lineTotal: 1 }, p).per === kind.basis,
    })),
  }
}

/**
 * For each line of a Trip: the change since the last purchase of the
 * product at the same store, and the cheapest of what it compares with
 * (shared/comparisons.ts: other chains' own brands, the same brand, the
 * kind, or the product) at another store in the previous `withinDays`
 * days; plus what buying that instead could have saved.
 */
export async function tripPriceReport(
  tripId: number,
  withinDays = CHEAPEST_WINDOW_DAYS
): Promise<TripPriceReport> {
  const trip = await getTrip(tripId)
  const cutoff = DateTime.fromISO(trip.date).minus({ days: withinDays }).toISODate()!
  const own = await ownBrands()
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
    const product = await Product.query().where('id', p.productId).preload('kind').firstOrFail()
    const compared = comparisonFor(product, me.per, own)
    const candidates = compared === 'product' ? obs : await kindObservations(product.kind!)
    const best = cheapestOf(
      candidates.filter(
        (o) =>
          comparesWith(compared, product, o, own) &&
          o.storeId !== null &&
          o.storeId !== trip.storeId &&
          o.date >= cutoff &&
          o.date <= trip.date
      )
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
            compared,
            store: best.storeName ?? 'Unknown store',
            date: best.date,
            product: best.product,
            brand: best.brand,
            sameProduct: best.productId === p.productId,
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

/** Something to buy: a product, or any product of a kind */
export type ShoppingTarget = { productId?: number; kindId?: number; quantity?: number }

/** One target's price at each store, and the store to buy it at */
type TargetPrices = {
  item: string
  stores: { storeId: number; store: string; product: string; price: number | null; date: string }[]
  bestStoreId: number | null
}

async function targetPrices(target: ShoppingTarget): Promise<TargetPrices> {
  if (target.productId !== undefined) {
    const prices = await productPrices(target.productId)
    return {
      item: prices.product.name,
      stores: prices.stores.flatMap((st) =>
        st.storeId === null
          ? []
          : [
              {
                storeId: st.storeId,
                store: st.storeName,
                product: prices.product.name,
                price: st.lastPrice,
                date: st.lastDate,
              },
            ]
      ),
      bestStoreId: prices.cheapestStore?.storeId ?? null,
    }
  }
  if (target.kindId === undefined) throw new Error('A product or a kind is required')
  // A kind is priced with what is usually bought there
  const prices = await kindPrices(target.kindId)
  const best = cheapestOf(
    prices.stores.map((st) => ({ ...st, normalizedPrice: st.usual.normalizedPrice }))
  )
  return {
    item: prices.kind.name,
    stores: prices.stores.map((st) => ({
      storeId: st.storeId,
      store: st.storeName,
      product: st.usual.product,
      price: st.usual.unitPrice,
      date: st.usual.date,
    })),
    bestStoreId: best?.storeId ?? null,
  }
}

/**
 * What a set of products and kinds would cost at each store, from the
 * latest known prices (a kind's usual product there), and the cheapest
 * split across stores.
 */
export async function compareStores(targets: ShoppingTarget[]): Promise<StoreComparison> {
  const totals = new Map<number, StoreEstimate>()
  const withoutPrices: string[] = []
  const splitPlan: StoreComparison['splitPlan'] = { total: 0, byStore: {} }
  for (const target of targets) {
    const prices = await targetPrices(target)
    if (!prices.stores.length) {
      withoutPrices.push(prices.item)
      continue
    }
    const qty = target.quantity ?? 1
    for (const st of prices.stores) {
      const estimate = totals.get(st.storeId) ?? {
        storeId: st.storeId,
        store: st.store,
        total: 0,
        covered: 0,
        coverage: '',
        items: [],
      }
      estimate.total += (st.price ?? 0) * qty
      estimate.covered++
      estimate.items.push({
        item: prices.item,
        product: st.product,
        price: st.price,
        date: st.date,
        cheapest: prices.bestStoreId === st.storeId,
      })
      totals.set(st.storeId, estimate)
    }
    const best = prices.stores.find((st) => st.storeId === prices.bestStoreId)
    if (best) {
      splitPlan.byStore[best.store] = [
        ...(splitPlan.byStore[best.store] ?? []),
        { product: best.product, price: best.price },
      ]
      splitPlan.total += (best.price ?? 0) * qty
    }
  }
  const stores = [...totals.values()]
    .map((t) => ({ ...t, total: round(t.total), coverage: `${t.covered}/${targets.length}` }))
    .sort((a, b) => b.covered - a.covered || a.total - b.total)
  return {
    stores,
    withoutPrices,
    splitPlan: { ...splitPlan, total: round(splitPlan.total) },
    note: 'Prices are the latest observed per store (per package or piece), not live prices; for a kind, the product usually bought there, so package sizes may differ. The cheapest store for each item is chosen per kg / l / piece. Coverage shows how many items have a known price at that store.',
  }
}

/** compareStores for the items of a list still to buy */
export async function compareStoresForList(listId: number): Promise<ListStoreComparison> {
  const list = await getShoppingList(listId)
  const items = list.items.filter((i) => !i.checked)
  const targets = items.flatMap<ShoppingTarget>((i) =>
    i.productId
      ? [{ productId: i.productId, quantity: i.quantity ?? 1 }]
      : i.kindId
        ? [{ kindId: i.kindId, quantity: i.quantity ?? 1 }]
        : []
  )
  return {
    list: { id: list.id, name: list.name },
    ...(await compareStores(targets)),
    itemsNotLinked: items.filter((i) => !i.productId && !i.kindId).map((i) => i.text),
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

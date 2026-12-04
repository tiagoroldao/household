import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import { createProduct, createStore } from '#services/catalogue'
import { createTrip, recordPurchases, updateTrip } from '#services/trips'
import { addListItem, createShoppingList } from '#services/shopping_lists'
import { createKind } from '#services/kinds'
import { checkOffShoppingList } from '#services/trips'
import {
  compareStoresForList,
  kindPrices,
  productPrices,
  recentPriceChanges,
  spendingSummary,
  tripPriceReport,
} from '#services/prices'

/** A trip at a store on a day, with lines; dates are pinned far from today */
async function tripAt(storeId: number, date: string, items: Parameters<typeof recordPurchases>[2]) {
  const trip = await createTrip({ storeId, date })
  await recordPurchases(trip.id, null, items)
  return trip
}

test.group('Prices', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('compares packages of different sizes per kg', async ({ assert }) => {
    const esselunga = await createStore({ name: 'Esselunga' })
    const lidl = await createStore({ name: 'Lidl' })
    const pasta = await createProduct({ name: 'Spaghetti', sizeValue: 500, sizeUnit: 'g' })
    await tripAt(esselunga.id, '2037-03-02', [{ productId: pasta.id, lineTotal: 1.2 }])
    await tripAt(lidl.id, '2037-03-03', [{ productId: pasta.id, quantity: 2, lineTotal: 1.8 }])

    const prices = await productPrices(pasta.id)
    assert.equal(prices.cheapestStore?.storeName, 'Lidl')
    assert.deepEqual(
      prices.stores.map((s) => [s.storeName, s.lastNormalized, s.per]),
      [
        ['Lidl', 1.8, 'kg'],
        ['Esselunga', 2.4, 'kg'],
      ]
    )
  })

  test("a trip's report: rise at the same store, cheaper elsewhere, saving", async ({ assert }) => {
    const esselunga = await createStore({ name: 'Esselunga' })
    const lidl = await createStore({ name: 'Lidl' })
    const milk = await createProduct({ name: 'Whole milk', sizeValue: 1, sizeUnit: 'l' })
    await tripAt(esselunga.id, '2037-03-02', [{ productId: milk.id, lineTotal: 1.5 }])
    await tripAt(lidl.id, '2037-03-05', [{ productId: milk.id, lineTotal: 1.2 }])
    const trip = await tripAt(esselunga.id, '2037-03-09', [
      { productId: milk.id, lineTotal: 1.6 },
      { rawText: 'UNREADABLE LINE', lineTotal: 0.5 },
    ])

    const report = await tripPriceReport(trip.id)
    const [line] = report.lines
    assert.equal(line.previousSameStore?.changePct, 6.7)
    assert.equal(line.bestElsewhere?.store, 'Lidl')
    assert.equal(line.bestElsewhere?.diffPct, 33.3)
    assert.lengthOf(report.priceRises, 1)
    assert.lengthOf(report.cheaperElsewhere, 1)
    assert.equal(report.potentialSaving, 0.4)
    assert.deepEqual(report.unmatchedLines, ['UNREADABLE LINE'])
  })

  test('recent price changes, largest rise first, flagging promotions', async ({ assert }) => {
    const store = await createStore({ name: 'Coop' })
    const coffee = await createProduct({ name: 'Coffee' })
    const eggs = await createProduct({ name: 'Eggs' })
    await tripAt(store.id, '2037-02-01', [
      { productId: coffee.id, lineTotal: 4 },
      { productId: eggs.id, lineTotal: 2 },
    ])
    await tripAt(store.id, '2037-03-01', [
      { productId: coffee.id, lineTotal: 5 },
      { productId: eggs.id, lineTotal: 1.5, discount: 0.5 },
    ])

    const changes = await recentPriceChanges(60, 1, DateTime.fromISO('2037-03-10'))
    assert.deepEqual(
      changes.map((c) => [c.product, c.changePct, c.promoInvolved]),
      [
        ['Coffee', 25, false],
        ['Eggs', -25, true],
      ]
    )
    // Outside the window: nothing
    assert.lengthOf(await recentPriceChanges(30, 1, DateTime.fromISO('2037-06-01')), 0)
  })

  test('estimates a list per store and the cheapest split', async ({ assert }) => {
    const a = await createStore({ name: 'A' })
    const b = await createStore({ name: 'B' })
    const bread = await createProduct({ name: 'Bread' })
    const cheese = await createProduct({ name: 'Cheese' })
    await tripAt(a.id, '2037-03-01', [
      { productId: bread.id, lineTotal: 2 },
      { productId: cheese.id, lineTotal: 5 },
    ])
    await tripAt(b.id, '2037-03-02', [
      { productId: bread.id, lineTotal: 3 },
      { productId: cheese.id, lineTotal: 4 },
    ])
    const list = await createShoppingList('Week')
    await addListItem(list.id, { text: 'Bread', productId: bread.id, quantity: 2 })
    await addListItem(list.id, { text: 'Cheese', productId: cheese.id })
    await addListItem(list.id, { text: 'Something new' })

    const comparison = await compareStoresForList(list.id)
    assert.deepEqual(
      comparison.stores.map((s) => [s.store, s.total, s.coverage]),
      [
        ['A', 9, '2/2'],
        ['B', 10, '2/2'],
      ]
    )
    assert.equal(comparison.splitPlan.total, 8)
    assert.deepEqual(Object.keys(comparison.splitPlan.byStore).sort(), ['A', 'B'])
    assert.deepEqual(comparison.itemsNotLinked, ['Something new'])
  })

  test('spending by store, category and month', async ({ assert }) => {
    const store = await createStore({ name: 'Coop' })
    const apples = await createProduct({ name: 'Apples', category: 'Produce' })
    await tripAt(store.id, '2037-02-10', [{ productId: apples.id, lineTotal: 3 }])
    const march = await tripAt(store.id, '2037-03-10', [{ rawText: 'MISC', lineTotal: 2 }])
    await updateTrip(march.id, { totalAmount: 2 })

    const spending = await spendingSummary('2037-01-01', '2037-12-31')
    assert.deepEqual(spending.byStore, [{ store: 'Coop', trips: 2, spent: 5 }])
    assert.deepEqual(spending.byCategory, [
      { category: 'Produce', spent: 3 },
      { category: 'Uncategorized', spent: 2 },
    ])
    assert.deepEqual(spending.byMonth, [
      { month: '2037-02', spent: 3 },
      { month: '2037-03', spent: 2 },
    ])
  })
})

test.group('Prices by kind', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  /** Basmati rice per kg: two brands with sizes, one without, at three stores */
  async function basmati() {
    const kind = await createKind({ name: 'Basmati rice', basis: 'kg' })
    const scotti = await createProduct({
      name: 'Basmati rice',
      brand: 'Scotti',
      sizeValue: 1,
      sizeUnit: 'kg',
      kindId: kind.id,
    })
    const lidl = await createProduct({
      name: 'Basmati rice',
      brand: 'Golden Sun',
      sizeValue: 500,
      sizeUnit: 'g',
      kindId: kind.id,
    })
    const unsized = await createProduct({ name: 'Basmati rice', brand: 'Gallo', kindId: kind.id })
    const emisfero = await createStore({ name: 'Emisfero', chain: 'Emisfero' })
    const lidlStore = await createStore({ name: 'Lidl Treviso', chain: 'Lidl' })
    const coop = await createStore({ name: 'Coop', chain: 'Coop' })
    return { kind, scotti, lidl, unsized, emisfero, lidlStore, coop }
  }

  test('usual and recent cheapest at each store, per kg', async ({ assert }) => {
    const { kind, scotti, lidl, unsized, emisfero, lidlStore, coop } = await basmati()
    await tripAt(emisfero.id, '2037-01-10', [
      { productId: scotti.id, lineTotal: 3.2 },
      { productId: unsized.id, lineTotal: 2 },
    ])
    // At Lidl: its own brand a year ago (1.80/kg), Scotti lately (3.00/kg)
    await tripAt(lidlStore.id, '2036-01-01', [{ productId: lidl.id, lineTotal: 0.9 }])
    await tripAt(lidlStore.id, '2037-03-01', [{ productId: scotti.id, lineTotal: 3 }])
    // At Coop, only long ago
    await tripAt(coop.id, '2036-06-01', [{ productId: lidl.id, lineTotal: 0.8 }])

    const prices = await kindPrices(kind.id, DateTime.fromISO('2037-03-10'))
    assert.deepEqual(
      prices.stores.map((s) => [
        s.storeName,
        s.usual.normalizedPrice,
        s.usual.product,
        s.cheapest?.normalizedPrice ?? null,
      ]),
      [
        ['Lidl Treviso', 3, 'Basmati rice', 3],
        ['Emisfero', 3.2, 'Basmati rice', 3.2],
        ['Coop', 1.6, 'Basmati rice', null],
      ]
    )
    assert.equal(prices.cheapestStore?.storeName, 'Lidl Treviso')
    // Gallo has no size: it can't be compared per kg, and is said so
    assert.deepEqual(
      prices.products.map((p) => [p.brand, p.comparable]),
      [
        ['Gallo', false],
        ['Golden Sun', true],
        ['Scotti', true],
      ]
    )
  })

  test("a trip's report compares with other brands of the kind", async ({ assert }) => {
    const { scotti, lidl, emisfero, lidlStore } = await basmati()
    await tripAt(lidlStore.id, '2037-03-01', [{ productId: lidl.id, lineTotal: 0.9 }])
    const trip = await tripAt(emisfero.id, '2037-03-09', [{ productId: scotti.id, lineTotal: 3.2 }])

    const report = await tripPriceReport(trip.id)
    const [line] = report.lines
    assert.deepInclude(line.bestElsewhere!, {
      store: 'Lidl Treviso',
      sameProduct: false,
      normalizedPrice: 1.8,
      diffPct: 77.8,
    })
  })

  test('a list item of a kind is priced with the usual product, and ticked by any', async ({
    assert,
  }) => {
    const { kind, scotti, lidl, emisfero, lidlStore } = await basmati()
    await tripAt(emisfero.id, '2037-03-01', [{ productId: scotti.id, lineTotal: 3.2 }])
    await tripAt(lidlStore.id, '2037-03-02', [{ productId: lidl.id, lineTotal: 0.9 }])
    const list = await createShoppingList('Week')
    // Linked to the kind by name: any brand will do
    const item = await addListItem(list.id, { text: 'basmati rice' })
    assert.equal(item.kindId, kind.id)
    assert.isNull(item.productId)

    const comparison = await compareStoresForList(list.id)
    assert.deepEqual(
      comparison.stores.map((s) => [s.store, s.total, s.items[0].product]),
      [
        ['Lidl Treviso', 0.9, 'Basmati rice'],
        ['Emisfero', 3.2, 'Basmati rice'],
      ]
    )
    // Cheapest per kg: Lidl's 1.80 beats Emisfero's 3.20
    assert.deepEqual(Object.keys(comparison.splitPlan.byStore), ['Lidl Treviso'])

    const trip = await createTrip({
      storeId: emisfero.id,
      shoppingListId: list.id,
      date: '2037-03-09',
    })
    await recordPurchases(trip.id, null, [{ productId: scotti.id, lineTotal: 3.2 }])
    assert.equal(await checkOffShoppingList(trip.id), 1)
  })
})

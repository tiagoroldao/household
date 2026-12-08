/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: typeof routes['health']
  dashboard: {
    index: typeof routes['dashboard.index']
  }
  trips: {
    store: typeof routes['trips.store']
    show: typeof routes['trips.show']
    update: typeof routes['trips.update']
    destroy: typeof routes['trips.destroy']
  }
  tripReceipts: {
    store: typeof routes['trip_receipts.store']
  }
  receipts: {
    show: typeof routes['receipts.show']
    reparse: typeof routes['receipts.reparse']
  }
  shoppingLists: {
    index: typeof routes['shopping_lists.index']
    store: typeof routes['shopping_lists.store']
    show: typeof routes['shopping_lists.show']
    update: typeof routes['shopping_lists.update']
    destroy: typeof routes['shopping_lists.destroy']
    clearChecked: typeof routes['shopping_lists.clear_checked']
  }
  listItems: {
    store: typeof routes['list_items.store']
    update: typeof routes['list_items.update']
    destroy: typeof routes['list_items.destroy']
  }
  products: {
    index: typeof routes['products.index']
    search: typeof routes['products.search']
    show: typeof routes['products.show']
    update: typeof routes['products.update']
    merge: typeof routes['products.merge']
  }
  kinds: {
    index: typeof routes['kinds.index']
    store: typeof routes['kinds.store']
    show: typeof routes['kinds.show']
    update: typeof routes['kinds.update']
    merge: typeof routes['kinds.merge']
    unmerge: typeof routes['kinds.unmerge']
  }
  stores: {
    index: typeof routes['stores.index']
    store: typeof routes['stores.store']
    update: typeof routes['stores.update']
  }
  settings: {
    index: typeof routes['settings.index']
  }
}

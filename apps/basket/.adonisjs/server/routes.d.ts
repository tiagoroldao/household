import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health': { paramsTuple?: []; params?: {} }
    'dashboard.index': { paramsTuple?: []; params?: {} }
    'trips.store': { paramsTuple?: []; params?: {} }
    'trips.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'trips.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'trips.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'trip_receipts.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.reparse': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.index': { paramsTuple?: []; params?: {} }
    'shopping_lists.store': { paramsTuple?: []; params?: {} }
    'shopping_lists.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.clear_checked': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.search': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'fromId': ParamValue} }
    'kinds.index': { paramsTuple?: []; params?: {} }
    'kinds.store': { paramsTuple?: []; params?: {} }
    'kinds.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'fromId': ParamValue} }
    'kinds.unmerge': { paramsTuple: [ParamValue]; params: {'mergeId': ParamValue} }
    'stores.index': { paramsTuple?: []; params?: {} }
    'stores.store': { paramsTuple?: []; params?: {} }
    'stores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.index': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'health': { paramsTuple?: []; params?: {} }
    'dashboard.index': { paramsTuple?: []; params?: {} }
    'trips.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.index': { paramsTuple?: []; params?: {} }
    'shopping_lists.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.search': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.index': { paramsTuple?: []; params?: {} }
    'kinds.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stores.index': { paramsTuple?: []; params?: {} }
    'settings.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'health': { paramsTuple?: []; params?: {} }
    'dashboard.index': { paramsTuple?: []; params?: {} }
    'trips.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.index': { paramsTuple?: []; params?: {} }
    'shopping_lists.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.search': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.index': { paramsTuple?: []; params?: {} }
    'kinds.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stores.index': { paramsTuple?: []; params?: {} }
    'settings.index': { paramsTuple?: []; params?: {} }
  }
  OPTIONS: {
  }
  POST: {
    'trips.store': { paramsTuple?: []; params?: {} }
    'trip_receipts.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.reparse': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.store': { paramsTuple?: []; params?: {} }
    'shopping_lists.clear_checked': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'fromId': ParamValue} }
    'kinds.store': { paramsTuple?: []; params?: {} }
    'kinds.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'fromId': ParamValue} }
    'kinds.unmerge': { paramsTuple: [ParamValue]; params: {'mergeId': ParamValue} }
    'stores.store': { paramsTuple?: []; params?: {} }
  }
  PUT: {
  }
  PATCH: {
    'trips.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'trips.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
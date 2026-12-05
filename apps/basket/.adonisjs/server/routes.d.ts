import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'setup.create': { paramsTuple?: []; params?: {} }
    'setup.store': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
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
    'stores.index': { paramsTuple?: []; params?: {} }
    'stores.store': { paramsTuple?: []; params?: {} }
    'stores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'settings.index': { paramsTuple?: []; params?: {} }
    'access_tokens.store': { paramsTuple?: []; params?: {} }
    'access_tokens.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'members.store': { paramsTuple?: []; params?: {} }
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  GET: {
    'health': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'setup.create': { paramsTuple?: []; params?: {} }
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
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  HEAD: {
    'health': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'setup.create': { paramsTuple?: []; params?: {} }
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
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  POST: {
    'session.store': { paramsTuple?: []; params?: {} }
    'setup.store': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'trips.store': { paramsTuple?: []; params?: {} }
    'trip_receipts.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.reparse': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.store': { paramsTuple?: []; params?: {} }
    'shopping_lists.clear_checked': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.merge': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'fromId': ParamValue} }
    'kinds.store': { paramsTuple?: []; params?: {} }
    'stores.store': { paramsTuple?: []; params?: {} }
    'access_tokens.store': { paramsTuple?: []; params?: {} }
    'members.store': { paramsTuple?: []; params?: {} }
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  PATCH: {
    'trips.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'kinds.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'stores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  DELETE: {
    'trips.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shopping_lists.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'list_items.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access_tokens.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  OPTIONS: {
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
  PUT: {
    'mcp': { paramsTuple?: []; params?: {} }
    'mcp.with_token': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
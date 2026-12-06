import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health': { paramsTuple?: []; params?: {} }
    'entries.index': { paramsTuple?: []; params?: {} }
    'entries.create': { paramsTuple?: []; params?: {} }
    'entries.store': { paramsTuple?: []; params?: {} }
    'entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'entries.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'entries.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'entries.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.index': { paramsTuple?: []; params?: {} }
    'threads.create': { paramsTuple?: []; params?: {} }
    'threads.store': { paramsTuple?: []; params?: {} }
    'threads.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access_log.index': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'health': { paramsTuple?: []; params?: {} }
    'entries.index': { paramsTuple?: []; params?: {} }
    'entries.create': { paramsTuple?: []; params?: {} }
    'entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'entries.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.index': { paramsTuple?: []; params?: {} }
    'threads.create': { paramsTuple?: []; params?: {} }
    'threads.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access_log.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'health': { paramsTuple?: []; params?: {} }
    'entries.index': { paramsTuple?: []; params?: {} }
    'entries.create': { paramsTuple?: []; params?: {} }
    'entries.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'entries.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.index': { paramsTuple?: []; params?: {} }
    'threads.create': { paramsTuple?: []; params?: {} }
    'threads.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access_log.index': { paramsTuple?: []; params?: {} }
  }
  OPTIONS: {
  }
  POST: {
    'entries.store': { paramsTuple?: []; params?: {} }
    'threads.store': { paramsTuple?: []; params?: {} }
  }
  PUT: {
    'entries.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
  }
  DELETE: {
    'entries.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'threads.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health': { paramsTuple?: []; params?: {} }
    'chores.today': { paramsTuple?: []; params?: {} }
    'chores.index': { paramsTuple?: []; params?: {} }
    'chores.create': { paramsTuple?: []; params?: {} }
    'chores.store': { paramsTuple?: []; params?: {} }
    'chores.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.skip': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.archive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'health': { paramsTuple?: []; params?: {} }
    'chores.today': { paramsTuple?: []; params?: {} }
    'chores.index': { paramsTuple?: []; params?: {} }
    'chores.create': { paramsTuple?: []; params?: {} }
    'chores.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  HEAD: {
    'health': { paramsTuple?: []; params?: {} }
    'chores.today': { paramsTuple?: []; params?: {} }
    'chores.index': { paramsTuple?: []; params?: {} }
    'chores.create': { paramsTuple?: []; params?: {} }
    'chores.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.edit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  OPTIONS: {
  }
  POST: {
    'chores.store': { paramsTuple?: []; params?: {} }
    'chores.complete': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.skip': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'chores.archive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'chores.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
  }
  DELETE: {
    'chores.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
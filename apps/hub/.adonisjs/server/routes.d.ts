import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'health': { paramsTuple?: []; params?: {} }
    'discovery': { paramsTuple?: []; params?: {} }
    'api.introspect': { paramsTuple?: []; params?: {} }
    'api.people': { paramsTuple?: []; params?: {} }
    'api.links': { paramsTuple?: []; params?: {} }
    'links.open': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'invites.show': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'invites.accept': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'interaction.show': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'interaction.login': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'interaction.consent': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'interaction.abort': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'home': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'people.index': { paramsTuple?: []; params?: {} }
    'access.index': { paramsTuple?: []; params?: {} }
    'clients.redirect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access.tokens.store': { paramsTuple?: []; params?: {} }
    'access.tokens.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access.connections.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'people.store': { paramsTuple?: []; params?: {} }
    'apps.index': { paramsTuple?: []; params?: {} }
    'apps.store': { paramsTuple?: []; params?: {} }
    'apps.refresh': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.rotate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.store': { paramsTuple?: []; params?: {} }
    'invites.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'clients.index': { paramsTuple?: []; params?: {} }
    'clients.store': { paramsTuple?: []; params?: {} }
    'clients.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'clients.redirect.allow': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'clients.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'health': { paramsTuple?: []; params?: {} }
    'discovery': { paramsTuple?: []; params?: {} }
    'api.people': { paramsTuple?: []; params?: {} }
    'api.links': { paramsTuple?: []; params?: {} }
    'links.open': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'invites.show': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'interaction.show': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'home': { paramsTuple?: []; params?: {} }
    'people.index': { paramsTuple?: []; params?: {} }
    'access.index': { paramsTuple?: []; params?: {} }
    'clients.redirect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.index': { paramsTuple?: []; params?: {} }
    'clients.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'health': { paramsTuple?: []; params?: {} }
    'discovery': { paramsTuple?: []; params?: {} }
    'api.people': { paramsTuple?: []; params?: {} }
    'api.links': { paramsTuple?: []; params?: {} }
    'links.open': { paramsTuple?: []; params?: {} }
    'session.create': { paramsTuple?: []; params?: {} }
    'invites.show': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'interaction.show': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'home': { paramsTuple?: []; params?: {} }
    'people.index': { paramsTuple?: []; params?: {} }
    'access.index': { paramsTuple?: []; params?: {} }
    'clients.redirect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.index': { paramsTuple?: []; params?: {} }
    'clients.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'api.introspect': { paramsTuple?: []; params?: {} }
    'session.store': { paramsTuple?: []; params?: {} }
    'invites.accept': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'interaction.login': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'interaction.consent': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'interaction.abort': { paramsTuple: [ParamValue]; params: {'uid': ParamValue} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'access.tokens.store': { paramsTuple?: []; params?: {} }
    'people.store': { paramsTuple?: []; params?: {} }
    'apps.store': { paramsTuple?: []; params?: {} }
    'apps.refresh': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.rotate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.store': { paramsTuple?: []; params?: {} }
    'clients.store': { paramsTuple?: []; params?: {} }
    'clients.redirect.allow': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  OPTIONS: {
  }
  PUT: {
    'clients.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
  }
  DELETE: {
    'access.tokens.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'access.connections.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'apps.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'clients.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
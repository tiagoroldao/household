/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'health': {
    methods: ["GET","HEAD"],
    pattern: '/healthz',
    tokens: [[0,"healthz"]],
    types: placeholder as Registry['health']['types'],
  },
  'discovery': {
    methods: ["GET","HEAD"],
    pattern: '/.well-known/household.json',
    tokens: [[0,".well-known"],[0,"household.json"]],
    types: placeholder as Registry['discovery']['types'],
  },
  'api.introspect': {
    methods: ["POST"],
    pattern: '/api/introspect',
    tokens: [[0,"api"],[0,"introspect"]],
    types: placeholder as Registry['api.introspect']['types'],
  },
  'api.people': {
    methods: ["GET","HEAD"],
    pattern: '/api/people',
    tokens: [[0,"api"],[0,"people"]],
    types: placeholder as Registry['api.people']['types'],
  },
  'api.links': {
    methods: ["GET","HEAD"],
    pattern: '/api/links',
    tokens: [[0,"api"],[0,"links"]],
    types: placeholder as Registry['api.links']['types'],
  },
  'links.open': {
    methods: ["GET","HEAD"],
    pattern: '/links/open',
    tokens: [[0,"links"],[0,"open"]],
    types: placeholder as Registry['links.open']['types'],
  },
  'session.create': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.create']['types'],
  },
  'session.store': {
    methods: ["POST"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['session.store']['types'],
  },
  'invites.show': {
    methods: ["GET","HEAD"],
    pattern: '/invite/:token',
    tokens: [[0,"invite"],[1,"token"]],
    types: placeholder as Registry['invites.show']['types'],
  },
  'invites.accept': {
    methods: ["POST"],
    pattern: '/invite/:token',
    tokens: [[0,"invite"],[1,"token"]],
    types: placeholder as Registry['invites.accept']['types'],
  },
  'interaction.show': {
    methods: ["GET","HEAD"],
    pattern: '/interaction/:uid',
    tokens: [[0,"interaction"],[1,"uid"]],
    types: placeholder as Registry['interaction.show']['types'],
  },
  'interaction.login': {
    methods: ["POST"],
    pattern: '/interaction/:uid/login',
    tokens: [[0,"interaction"],[1,"uid"],[0,"login"]],
    types: placeholder as Registry['interaction.login']['types'],
  },
  'interaction.consent': {
    methods: ["POST"],
    pattern: '/interaction/:uid/consent',
    tokens: [[0,"interaction"],[1,"uid"],[0,"consent"]],
    types: placeholder as Registry['interaction.consent']['types'],
  },
  'interaction.abort': {
    methods: ["POST"],
    pattern: '/interaction/:uid/abort',
    tokens: [[0,"interaction"],[1,"uid"],[0,"abort"]],
    types: placeholder as Registry['interaction.abort']['types'],
  },
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'people.index': {
    methods: ["GET","HEAD"],
    pattern: '/people',
    tokens: [[0,"people"]],
    types: placeholder as Registry['people.index']['types'],
  },
  'access.index': {
    methods: ["GET","HEAD"],
    pattern: '/access',
    tokens: [[0,"access"]],
    types: placeholder as Registry['access.index']['types'],
  },
  'clients.redirect': {
    methods: ["GET","HEAD"],
    pattern: '/clients/:id/redirect',
    tokens: [[0,"clients"],[1,"id"],[0,"redirect"]],
    types: placeholder as Registry['clients.redirect']['types'],
  },
  'access.tokens.store': {
    methods: ["POST"],
    pattern: '/access/tokens',
    tokens: [[0,"access"],[0,"tokens"]],
    types: placeholder as Registry['access.tokens.store']['types'],
  },
  'access.tokens.destroy': {
    methods: ["DELETE"],
    pattern: '/access/tokens/:id',
    tokens: [[0,"access"],[0,"tokens"],[1,"id"]],
    types: placeholder as Registry['access.tokens.destroy']['types'],
  },
  'access.connections.destroy': {
    methods: ["DELETE"],
    pattern: '/access/connections/:id',
    tokens: [[0,"access"],[0,"connections"],[1,"id"]],
    types: placeholder as Registry['access.connections.destroy']['types'],
  },
  'people.store': {
    methods: ["POST"],
    pattern: '/people',
    tokens: [[0,"people"]],
    types: placeholder as Registry['people.store']['types'],
  },
  'apps.index': {
    methods: ["GET","HEAD"],
    pattern: '/apps',
    tokens: [[0,"apps"]],
    types: placeholder as Registry['apps.index']['types'],
  },
  'apps.store': {
    methods: ["POST"],
    pattern: '/apps',
    tokens: [[0,"apps"]],
    types: placeholder as Registry['apps.store']['types'],
  },
  'apps.refresh': {
    methods: ["POST"],
    pattern: '/apps/:id/refresh',
    tokens: [[0,"apps"],[1,"id"],[0,"refresh"]],
    types: placeholder as Registry['apps.refresh']['types'],
  },
  'apps.rotate': {
    methods: ["POST"],
    pattern: '/apps/:id/rotate',
    tokens: [[0,"apps"],[1,"id"],[0,"rotate"]],
    types: placeholder as Registry['apps.rotate']['types'],
  },
  'apps.destroy': {
    methods: ["DELETE"],
    pattern: '/apps/:id',
    tokens: [[0,"apps"],[1,"id"]],
    types: placeholder as Registry['apps.destroy']['types'],
  },
  'invites.store': {
    methods: ["POST"],
    pattern: '/invites',
    tokens: [[0,"invites"]],
    types: placeholder as Registry['invites.store']['types'],
  },
  'invites.destroy': {
    methods: ["DELETE"],
    pattern: '/invites/:id',
    tokens: [[0,"invites"],[1,"id"]],
    types: placeholder as Registry['invites.destroy']['types'],
  },
  'clients.index': {
    methods: ["GET","HEAD"],
    pattern: '/clients',
    tokens: [[0,"clients"]],
    types: placeholder as Registry['clients.index']['types'],
  },
  'clients.store': {
    methods: ["POST"],
    pattern: '/clients',
    tokens: [[0,"clients"]],
    types: placeholder as Registry['clients.store']['types'],
  },
  'clients.update': {
    methods: ["PUT"],
    pattern: '/clients/:id',
    tokens: [[0,"clients"],[1,"id"]],
    types: placeholder as Registry['clients.update']['types'],
  },
  'clients.redirect.allow': {
    methods: ["POST"],
    pattern: '/clients/:id/redirect',
    tokens: [[0,"clients"],[1,"id"],[0,"redirect"]],
    types: placeholder as Registry['clients.redirect.allow']['types'],
  },
  'clients.destroy': {
    methods: ["DELETE"],
    pattern: '/clients/:id',
    tokens: [[0,"clients"],[1,"id"]],
    types: placeholder as Registry['clients.destroy']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}

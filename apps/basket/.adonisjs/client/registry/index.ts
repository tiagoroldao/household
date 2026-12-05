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
  'setup.create': {
    methods: ["GET","HEAD"],
    pattern: '/setup',
    tokens: [[0,"setup"]],
    types: placeholder as Registry['setup.create']['types'],
  },
  'setup.store': {
    methods: ["POST"],
    pattern: '/setup',
    tokens: [[0,"setup"]],
    types: placeholder as Registry['setup.store']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/logout',
    tokens: [[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'dashboard.index': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['dashboard.index']['types'],
  },
  'trips.store': {
    methods: ["POST"],
    pattern: '/trips',
    tokens: [[0,"trips"]],
    types: placeholder as Registry['trips.store']['types'],
  },
  'trips.show': {
    methods: ["GET","HEAD"],
    pattern: '/trips/:id',
    tokens: [[0,"trips"],[1,"id"]],
    types: placeholder as Registry['trips.show']['types'],
  },
  'trips.update': {
    methods: ["PATCH"],
    pattern: '/trips/:id',
    tokens: [[0,"trips"],[1,"id"]],
    types: placeholder as Registry['trips.update']['types'],
  },
  'trips.destroy': {
    methods: ["DELETE"],
    pattern: '/trips/:id',
    tokens: [[0,"trips"],[1,"id"]],
    types: placeholder as Registry['trips.destroy']['types'],
  },
  'trip_receipts.store': {
    methods: ["POST"],
    pattern: '/trips/:id/receipts',
    tokens: [[0,"trips"],[1,"id"],[0,"receipts"]],
    types: placeholder as Registry['trip_receipts.store']['types'],
  },
  'receipts.show': {
    methods: ["GET","HEAD"],
    pattern: '/receipts/:id/image',
    tokens: [[0,"receipts"],[1,"id"],[0,"image"]],
    types: placeholder as Registry['receipts.show']['types'],
  },
  'receipts.reparse': {
    methods: ["POST"],
    pattern: '/receipts/:id/reparse',
    tokens: [[0,"receipts"],[1,"id"],[0,"reparse"]],
    types: placeholder as Registry['receipts.reparse']['types'],
  },
  'shopping_lists.index': {
    methods: ["GET","HEAD"],
    pattern: '/lists',
    tokens: [[0,"lists"]],
    types: placeholder as Registry['shopping_lists.index']['types'],
  },
  'shopping_lists.store': {
    methods: ["POST"],
    pattern: '/lists',
    tokens: [[0,"lists"]],
    types: placeholder as Registry['shopping_lists.store']['types'],
  },
  'shopping_lists.show': {
    methods: ["GET","HEAD"],
    pattern: '/lists/:id',
    tokens: [[0,"lists"],[1,"id"]],
    types: placeholder as Registry['shopping_lists.show']['types'],
  },
  'shopping_lists.update': {
    methods: ["PATCH"],
    pattern: '/lists/:id',
    tokens: [[0,"lists"],[1,"id"]],
    types: placeholder as Registry['shopping_lists.update']['types'],
  },
  'shopping_lists.destroy': {
    methods: ["DELETE"],
    pattern: '/lists/:id',
    tokens: [[0,"lists"],[1,"id"]],
    types: placeholder as Registry['shopping_lists.destroy']['types'],
  },
  'shopping_lists.clear_checked': {
    methods: ["POST"],
    pattern: '/lists/:id/clear-checked',
    tokens: [[0,"lists"],[1,"id"],[0,"clear-checked"]],
    types: placeholder as Registry['shopping_lists.clear_checked']['types'],
  },
  'list_items.store': {
    methods: ["POST"],
    pattern: '/lists/:id/items',
    tokens: [[0,"lists"],[1,"id"],[0,"items"]],
    types: placeholder as Registry['list_items.store']['types'],
  },
  'list_items.update': {
    methods: ["PATCH"],
    pattern: '/list-items/:id',
    tokens: [[0,"list-items"],[1,"id"]],
    types: placeholder as Registry['list_items.update']['types'],
  },
  'list_items.destroy': {
    methods: ["DELETE"],
    pattern: '/list-items/:id',
    tokens: [[0,"list-items"],[1,"id"]],
    types: placeholder as Registry['list_items.destroy']['types'],
  },
  'products.index': {
    methods: ["GET","HEAD"],
    pattern: '/products',
    tokens: [[0,"products"]],
    types: placeholder as Registry['products.index']['types'],
  },
  'products.search': {
    methods: ["GET","HEAD"],
    pattern: '/products/search',
    tokens: [[0,"products"],[0,"search"]],
    types: placeholder as Registry['products.search']['types'],
  },
  'products.show': {
    methods: ["GET","HEAD"],
    pattern: '/products/:id',
    tokens: [[0,"products"],[1,"id"]],
    types: placeholder as Registry['products.show']['types'],
  },
  'products.update': {
    methods: ["PATCH"],
    pattern: '/products/:id',
    tokens: [[0,"products"],[1,"id"]],
    types: placeholder as Registry['products.update']['types'],
  },
  'products.merge': {
    methods: ["POST"],
    pattern: '/products/:id/merge/:fromId',
    tokens: [[0,"products"],[1,"id"],[0,"merge"],[1,"fromId"]],
    types: placeholder as Registry['products.merge']['types'],
  },
  'kinds.index': {
    methods: ["GET","HEAD"],
    pattern: '/kinds',
    tokens: [[0,"kinds"]],
    types: placeholder as Registry['kinds.index']['types'],
  },
  'kinds.store': {
    methods: ["POST"],
    pattern: '/kinds',
    tokens: [[0,"kinds"]],
    types: placeholder as Registry['kinds.store']['types'],
  },
  'kinds.show': {
    methods: ["GET","HEAD"],
    pattern: '/kinds/:id',
    tokens: [[0,"kinds"],[1,"id"]],
    types: placeholder as Registry['kinds.show']['types'],
  },
  'kinds.update': {
    methods: ["PATCH"],
    pattern: '/kinds/:id',
    tokens: [[0,"kinds"],[1,"id"]],
    types: placeholder as Registry['kinds.update']['types'],
  },
  'stores.index': {
    methods: ["GET","HEAD"],
    pattern: '/stores',
    tokens: [[0,"stores"]],
    types: placeholder as Registry['stores.index']['types'],
  },
  'stores.store': {
    methods: ["POST"],
    pattern: '/stores',
    tokens: [[0,"stores"]],
    types: placeholder as Registry['stores.store']['types'],
  },
  'stores.update': {
    methods: ["PATCH"],
    pattern: '/stores/:id',
    tokens: [[0,"stores"],[1,"id"]],
    types: placeholder as Registry['stores.update']['types'],
  },
  'settings.index': {
    methods: ["GET","HEAD"],
    pattern: '/settings',
    tokens: [[0,"settings"]],
    types: placeholder as Registry['settings.index']['types'],
  },
  'access_tokens.store': {
    methods: ["POST"],
    pattern: '/settings/tokens',
    tokens: [[0,"settings"],[0,"tokens"]],
    types: placeholder as Registry['access_tokens.store']['types'],
  },
  'access_tokens.destroy': {
    methods: ["DELETE"],
    pattern: '/settings/tokens/:id',
    tokens: [[0,"settings"],[0,"tokens"],[1,"id"]],
    types: placeholder as Registry['access_tokens.destroy']['types'],
  },
  'members.store': {
    methods: ["POST"],
    pattern: '/settings/members',
    tokens: [[0,"settings"],[0,"members"]],
    types: placeholder as Registry['members.store']['types'],
  },
  'mcp': {
    methods: ["HEAD","OPTIONS","GET","POST","PUT","PATCH","DELETE"],
    pattern: '/mcp',
    tokens: [[0,"mcp"]],
    types: placeholder as Registry['mcp']['types'],
  },
  'mcp.with_token': {
    methods: ["HEAD","OPTIONS","GET","POST","PUT","PATCH","DELETE"],
    pattern: '/mcp/:token',
    tokens: [[0,"mcp"],[1,"token"]],
    types: placeholder as Registry['mcp.with_token']['types'],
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

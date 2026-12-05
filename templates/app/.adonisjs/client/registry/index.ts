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
  'items.index': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['items.index']['types'],
  },
  'items.store': {
    methods: ["POST"],
    pattern: '/items',
    tokens: [[0,"items"]],
    types: placeholder as Registry['items.store']['types'],
  },
  'items.show': {
    methods: ["GET","HEAD"],
    pattern: '/items/:id',
    tokens: [[0,"items"],[1,"id"]],
    types: placeholder as Registry['items.show']['types'],
  },
  'items.destroy': {
    methods: ["DELETE"],
    pattern: '/items/:id',
    tokens: [[0,"items"],[1,"id"]],
    types: placeholder as Registry['items.destroy']['types'],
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

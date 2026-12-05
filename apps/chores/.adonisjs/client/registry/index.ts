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
  'chores.today': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['chores.today']['types'],
  },
  'chores.index': {
    methods: ["GET","HEAD"],
    pattern: '/chores',
    tokens: [[0,"chores"]],
    types: placeholder as Registry['chores.index']['types'],
  },
  'chores.create': {
    methods: ["GET","HEAD"],
    pattern: '/chores/new',
    tokens: [[0,"chores"],[0,"new"]],
    types: placeholder as Registry['chores.create']['types'],
  },
  'chores.store': {
    methods: ["POST"],
    pattern: '/chores',
    tokens: [[0,"chores"]],
    types: placeholder as Registry['chores.store']['types'],
  },
  'chores.show': {
    methods: ["GET","HEAD"],
    pattern: '/chores/:id',
    tokens: [[0,"chores"],[1,"id"]],
    types: placeholder as Registry['chores.show']['types'],
  },
  'chores.edit': {
    methods: ["GET","HEAD"],
    pattern: '/chores/:id/edit',
    tokens: [[0,"chores"],[1,"id"],[0,"edit"]],
    types: placeholder as Registry['chores.edit']['types'],
  },
  'chores.update': {
    methods: ["PUT"],
    pattern: '/chores/:id',
    tokens: [[0,"chores"],[1,"id"]],
    types: placeholder as Registry['chores.update']['types'],
  },
  'chores.complete': {
    methods: ["POST"],
    pattern: '/chores/:id/complete',
    tokens: [[0,"chores"],[1,"id"],[0,"complete"]],
    types: placeholder as Registry['chores.complete']['types'],
  },
  'chores.skip': {
    methods: ["POST"],
    pattern: '/chores/:id/skip',
    tokens: [[0,"chores"],[1,"id"],[0,"skip"]],
    types: placeholder as Registry['chores.skip']['types'],
  },
  'chores.archive': {
    methods: ["POST"],
    pattern: '/chores/:id/archive',
    tokens: [[0,"chores"],[1,"id"],[0,"archive"]],
    types: placeholder as Registry['chores.archive']['types'],
  },
  'chores.destroy': {
    methods: ["DELETE"],
    pattern: '/chores/:id',
    tokens: [[0,"chores"],[1,"id"]],
    types: placeholder as Registry['chores.destroy']['types'],
  },
  'categories.index': {
    methods: ["GET","HEAD"],
    pattern: '/categories',
    tokens: [[0,"categories"]],
    types: placeholder as Registry['categories.index']['types'],
  },
  'categories.store': {
    methods: ["POST"],
    pattern: '/categories',
    tokens: [[0,"categories"]],
    types: placeholder as Registry['categories.store']['types'],
  },
  'categories.update': {
    methods: ["PUT"],
    pattern: '/categories/:id',
    tokens: [[0,"categories"],[1,"id"]],
    types: placeholder as Registry['categories.update']['types'],
  },
  'categories.destroy': {
    methods: ["DELETE"],
    pattern: '/categories/:id',
    tokens: [[0,"categories"],[1,"id"]],
    types: placeholder as Registry['categories.destroy']['types'],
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

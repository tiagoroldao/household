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
  'entries.index': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['entries.index']['types'],
  },
  'entries.create': {
    methods: ["GET","HEAD"],
    pattern: '/entries/new',
    tokens: [[0,"entries"],[0,"new"]],
    types: placeholder as Registry['entries.create']['types'],
  },
  'entries.store': {
    methods: ["POST"],
    pattern: '/entries',
    tokens: [[0,"entries"]],
    types: placeholder as Registry['entries.store']['types'],
  },
  'entries.show': {
    methods: ["GET","HEAD"],
    pattern: '/entries/:id',
    tokens: [[0,"entries"],[1,"id"]],
    types: placeholder as Registry['entries.show']['types'],
  },
  'entries.edit': {
    methods: ["GET","HEAD"],
    pattern: '/entries/:id/edit',
    tokens: [[0,"entries"],[1,"id"],[0,"edit"]],
    types: placeholder as Registry['entries.edit']['types'],
  },
  'entries.update': {
    methods: ["PUT"],
    pattern: '/entries/:id',
    tokens: [[0,"entries"],[1,"id"]],
    types: placeholder as Registry['entries.update']['types'],
  },
  'entries.destroy': {
    methods: ["DELETE"],
    pattern: '/entries/:id',
    tokens: [[0,"entries"],[1,"id"]],
    types: placeholder as Registry['entries.destroy']['types'],
  },
  'threads.index': {
    methods: ["GET","HEAD"],
    pattern: '/threads',
    tokens: [[0,"threads"]],
    types: placeholder as Registry['threads.index']['types'],
  },
  'threads.create': {
    methods: ["GET","HEAD"],
    pattern: '/threads/new',
    tokens: [[0,"threads"],[0,"new"]],
    types: placeholder as Registry['threads.create']['types'],
  },
  'threads.store': {
    methods: ["POST"],
    pattern: '/threads',
    tokens: [[0,"threads"]],
    types: placeholder as Registry['threads.store']['types'],
  },
  'threads.show': {
    methods: ["GET","HEAD"],
    pattern: '/threads/:id',
    tokens: [[0,"threads"],[1,"id"]],
    types: placeholder as Registry['threads.show']['types'],
  },
  'threads.update': {
    methods: ["PUT"],
    pattern: '/threads/:id',
    tokens: [[0,"threads"],[1,"id"]],
    types: placeholder as Registry['threads.update']['types'],
  },
  'threads.destroy': {
    methods: ["DELETE"],
    pattern: '/threads/:id',
    tokens: [[0,"threads"],[1,"id"]],
    types: placeholder as Registry['threads.destroy']['types'],
  },
  'access_log.index': {
    methods: ["GET","HEAD"],
    pattern: '/access-log',
    tokens: [[0,"access-log"]],
    types: placeholder as Registry['access_log.index']['types'],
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

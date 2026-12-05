/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: (typeof routes)['health']
  entries: {
    index: (typeof routes)['entries.index']
    create: (typeof routes)['entries.create']
    store: (typeof routes)['entries.store']
    show: (typeof routes)['entries.show']
    edit: (typeof routes)['entries.edit']
    update: (typeof routes)['entries.update']
    destroy: (typeof routes)['entries.destroy']
  }
  accessLog: {
    index: (typeof routes)['access_log.index']
  }
}

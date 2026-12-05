/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: typeof routes['health']
  items: {
    index: typeof routes['items.index']
    store: typeof routes['items.store']
    show: typeof routes['items.show']
    destroy: typeof routes['items.destroy']
  }
}

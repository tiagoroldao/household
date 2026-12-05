/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  health: typeof routes['health']
  chores: {
    today: typeof routes['chores.today']
    index: typeof routes['chores.index']
    create: typeof routes['chores.create']
    store: typeof routes['chores.store']
    show: typeof routes['chores.show']
    edit: typeof routes['chores.edit']
    update: typeof routes['chores.update']
    complete: typeof routes['chores.complete']
    skip: typeof routes['chores.skip']
    archive: typeof routes['chores.archive']
    destroy: typeof routes['chores.destroy']
  }
  categories: {
    index: typeof routes['categories.index']
    store: typeof routes['categories.store']
    update: typeof routes['categories.update']
    destroy: typeof routes['categories.destroy']
  }
}

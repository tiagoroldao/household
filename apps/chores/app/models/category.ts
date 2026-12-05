import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { CategorySchema } from '#database/schema'
import Chore from '#models/chore'

export default class Category extends CategorySchema {
  @hasMany(() => Chore)
  declare chores: HasMany<typeof Chore>
}

import { ChainSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Store from '#models/store'
import { jsonArray } from '#database/json_column'

export default class Chain extends ChainSchema {
  /** Brands of its own (Selex): they compare with other chains' own brands */
  @column(jsonArray)
  declare ownBrands: string[]

  @hasMany(() => Store)
  declare stores: HasMany<typeof Store>
}

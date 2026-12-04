import { StoreSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Trip from '#models/trip'
import { jsonArray } from '#database/json_column'

export default class Store extends StoreSchema {
  @column(jsonArray)
  declare aliases: string[]

  @hasMany(() => Trip)
  declare trips: HasMany<typeof Trip>
}

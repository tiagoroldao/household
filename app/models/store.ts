import { StoreSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import Trip from '#models/trip'
import Chain from '#models/chain'
import { jsonArray } from '#database/json_column'

export default class Store extends StoreSchema {
  @column(jsonArray)
  declare aliases: string[]

  @belongsTo(() => Chain)
  declare chain: BelongsTo<typeof Chain>

  @hasMany(() => Trip)
  declare trips: HasMany<typeof Trip>
}

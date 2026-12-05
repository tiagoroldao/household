import { ProductSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import type { SizeUnit } from '#shared/statuses'
import Purchase from '#models/purchase'
import Kind from '#models/kind'
import { jsonArray } from '#database/json_column'

export default class Product extends ProductSchema {
  @column(jsonArray)
  declare aliases: string[]

  @column()
  declare sizeUnit: SizeUnit | null

  @belongsTo(() => Kind)
  declare kind: BelongsTo<typeof Kind>

  @hasMany(() => Purchase)
  declare purchases: HasMany<typeof Purchase>
}

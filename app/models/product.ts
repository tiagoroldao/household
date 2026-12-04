import { ProductSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import type { SizeUnit } from '#shared/statuses'
import Purchase from '#models/purchase'
import { jsonArray } from '#database/json_column'

export default class Product extends ProductSchema {
  @column(jsonArray)
  declare aliases: string[]

  @column()
  declare sizeUnit: SizeUnit | null

  @hasMany(() => Purchase)
  declare purchases: HasMany<typeof Purchase>
}

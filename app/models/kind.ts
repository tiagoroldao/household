import { KindSchema } from '#database/schema'
import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import type { PriceBasis } from '#shared/unit_prices'
import Product from '#models/product'

export default class Kind extends KindSchema {
  @column()
  declare basis: PriceBasis

  @hasMany(() => Product)
  declare products: HasMany<typeof Product>
}

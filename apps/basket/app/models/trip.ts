import { TripSchema } from '#database/schema'
import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import type { TripStatus } from '#shared/statuses'
import Store from '#models/store'
import ShoppingList from '#models/shopping_list'
import Receipt from '#models/receipt'
import Purchase from '#models/purchase'

/**
 * A shopping trip: a visit to a store, with its receipt photos and the
 * lines parsed from them (GLOSSARY.md).
 */
export default class Trip extends TripSchema {
  @column()
  declare status: TripStatus

  @belongsTo(() => Store)
  declare store: BelongsTo<typeof Store>

  @belongsTo(() => ShoppingList)
  declare shoppingList: BelongsTo<typeof ShoppingList>

  @hasMany(() => Receipt)
  declare receipts: HasMany<typeof Receipt>

  @hasMany(() => Purchase)
  declare purchases: HasMany<typeof Purchase>
}

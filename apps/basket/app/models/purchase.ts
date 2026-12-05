import { PurchaseSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { PurchaseUnit } from '#shared/statuses'
import Trip from '#models/trip'
import Product from '#models/product'
import Receipt from '#models/receipt'

/**
 * One receipt line: what was bought on a Trip and what was paid for it.
 */
export default class Purchase extends PurchaseSchema {
  @column()
  declare unit: PurchaseUnit

  @belongsTo(() => Trip)
  declare trip: BelongsTo<typeof Trip>

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @belongsTo(() => Receipt)
  declare receipt: BelongsTo<typeof Receipt>
}

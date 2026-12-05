import { ReceiptSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { ReceiptStatus } from '#shared/statuses'
import Trip from '#models/trip'

export default class Receipt extends ReceiptSchema {
  @column()
  declare status: ReceiptStatus

  @belongsTo(() => Trip)
  declare trip: BelongsTo<typeof Trip>
}

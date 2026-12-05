import { ReceiptNameSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Chain from '#models/chain'
import Product from '#models/product'
import Store from '#models/store'

export default class ReceiptName extends ReceiptNameSchema {
  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @belongsTo(() => Chain)
  declare chain: BelongsTo<typeof Chain>

  @belongsTo(() => Store)
  declare store: BelongsTo<typeof Store>
}

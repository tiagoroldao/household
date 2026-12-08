import { KindMergeSchema } from '#database/schema'
import { belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { PriceBasis } from '#shared/unit_prices'
import Kind from '#models/kind'
import { json } from '#database/json_column'

/** A kind merged into another, as it was: enough to undo the merge (ADR 0008) */
export default class KindMerge extends KindMergeSchema {
  @column()
  declare basis: PriceBasis

  @column(json)
  declare productIds: number[]

  @column(json)
  declare listItemIds: number[]

  @column(json)
  declare intoBefore: { brandMatters: boolean | null; notes: string | null }

  @column(json)
  declare intoAfter: { brandMatters: boolean | null; notes: string | null }

  @belongsTo(() => Kind, { foreignKey: 'intoKindId' })
  declare into: BelongsTo<typeof Kind>
}

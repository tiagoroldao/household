import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { CompletionSchema } from '#database/schema'
import Chore from '#models/chore'

export default class Completion extends CompletionSchema {
  @belongsTo(() => Chore)
  declare chore: BelongsTo<typeof Chore>
}

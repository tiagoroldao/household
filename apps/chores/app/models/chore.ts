import { belongsTo, column, hasMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany } from '@adonisjs/lucid/types/relations'
import { ChoreSchema } from '#database/schema'
import { jsonColumn } from '#database/json_column'
import type { Schedule } from '#shared/schedules'
import Category from '#models/category'
import Completion from '#models/completion'

export default class Chore extends ChoreSchema {
  @column(jsonColumn<Schedule>({ kind: 'every', count: 7, unit: 'days', fromLastDone: true }))
  declare schedule: Schedule

  @belongsTo(() => Category)
  declare category: BelongsTo<typeof Category>

  @hasMany(() => Completion)
  declare completions: HasMany<typeof Completion>
}

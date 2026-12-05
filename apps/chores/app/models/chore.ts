import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { ChoreSchema } from '#database/schema'
import { jsonColumn } from '#database/json_column'
import type { Schedule } from '#shared/schedules'
import Completion from '#models/completion'

export default class Chore extends ChoreSchema {
  @column(jsonColumn<Schedule>({ kind: 'interval', days: 7 }))
  declare schedule: Schedule

  @hasMany(() => Completion)
  declare completions: HasMany<typeof Completion>
}

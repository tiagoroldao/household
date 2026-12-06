import { column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { EntrySchema } from '#database/schema'
import { jsonArray } from '#database/json_column'
import Fact from '#models/fact'

/** A journal entry (GLOSSARY.md). Who may see it: app/services/entries.ts */
export default class Entry extends EntrySchema {
  @column(jsonArray)
  declare people: string[]

  @column(jsonArray)
  declare tags: string[]

  @column(jsonArray)
  declare links: string[]

  @hasMany(() => Fact)
  declare facts: HasMany<typeof Fact>
}

import { column } from '@adonisjs/lucid/orm'
import { EntrySchema } from '#database/schema'
import { jsonArray } from '#database/json_column'

/** A journal entry (GLOSSARY.md). Who may see it: app/services/entries.ts */
export default class Entry extends EntrySchema {
  @column(jsonArray)
  declare people: string[]

  @column(jsonArray)
  declare tags: string[]

  @column(jsonArray)
  declare links: string[]
}

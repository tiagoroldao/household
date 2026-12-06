import { column } from '@adonisjs/lucid/orm'
import { ThreadSchema } from '#database/schema'
import { jsonArray } from '#database/json_column'

/** A thread: entries about one episode (GLOSSARY.md). Who may see it: app/services/threads.ts */
export default class Thread extends ThreadSchema {
  @column(jsonArray)
  declare people: string[]
}

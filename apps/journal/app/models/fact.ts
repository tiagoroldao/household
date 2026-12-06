import { column } from '@adonisjs/lucid/orm'
import { FactSchema } from '#database/schema'
import { jsonObject } from '#database/json_column'

/** A fact of an entry (GLOSSARY.md); its types: shared/facts.ts */
export default class Fact extends FactSchema {
  @column(jsonObject)
  declare data: Record<string, string | number>
}

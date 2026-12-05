import { column } from '@adonisjs/lucid/orm'
import { ClientSchema } from '#database/schema'
import { jsonArray } from '#database/json_column'

/** An OAuth client an admin registered: an MCP client such as claude.ai or Claude Code */
export default class Client extends ClientSchema {
  static selfAssignPrimaryKey = true

  @column(jsonArray)
  declare redirectUris: string[]
}

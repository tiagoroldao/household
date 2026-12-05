import { column } from '@adonisjs/lucid/orm'
import { PersonalAccessTokenSchema } from '#database/schema'
import { jsonArray } from '#database/json_column'

/** A token a member made for a client that can't do OAuth (`hhp_…`) */
export default class PersonalAccessToken extends PersonalAccessTokenSchema {
  @column(jsonArray)
  declare scopes: string[]
}

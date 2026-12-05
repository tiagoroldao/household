import { randomUUID } from 'node:crypto'
import { beforeCreate, hasOne } from '@adonisjs/lucid/orm'
import type { HasOne } from '@adonisjs/lucid/types/relations'
import { PersonSchema } from '#database/schema'
import Account from '#models/account'

/** Someone in the household, children included. Apps store their id. */
export default class Person extends PersonSchema {
  static selfAssignPrimaryKey = true

  @hasOne(() => Account)
  declare account: HasOne<typeof Account>

  @beforeCreate()
  static assignId(person: Person) {
    person.id ??= randomUUID()
  }
}

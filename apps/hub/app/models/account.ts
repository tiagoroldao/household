import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { AccountSchema } from '#database/schema'
import Person from '#models/person'

/** A person who signs in: to the hub, and through it to every app */
export default class Account extends compose(AccountSchema, withAuthFinder(hash)) {
  @belongsTo(() => Person)
  declare person: BelongsTo<typeof Person>
}

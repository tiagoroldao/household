import { ChainSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import Store from '#models/store'

export default class Chain extends ChainSchema {
  @hasMany(() => Store)
  declare stores: HasMany<typeof Store>
}

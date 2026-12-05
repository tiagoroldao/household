import { ShoppingListSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import ListItem from '#models/list_item'

export default class ShoppingList extends ShoppingListSchema {
  @hasMany(() => ListItem)
  declare items: HasMany<typeof ListItem>
}

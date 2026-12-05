import { ListItemSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Product from '#models/product'
import Kind from '#models/kind'
import ShoppingList from '#models/shopping_list'

export default class ListItem extends ListItemSchema {
  @belongsTo(() => ShoppingList)
  declare shoppingList: BelongsTo<typeof ShoppingList>

  @belongsTo(() => Product)
  declare product: BelongsTo<typeof Product>

  @belongsTo(() => Kind)
  declare kind: BelongsTo<typeof Kind>
}

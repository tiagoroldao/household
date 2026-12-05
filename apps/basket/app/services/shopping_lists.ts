import db from '@adonisjs/lucid/services/db'
import ShoppingList from '#models/shopping_list'
import ListItem from '#models/list_item'
import { AUTO_LINK_SCORE } from '#shared/matching'
import type { ListItemView, ShoppingListSummary, ShoppingListView } from '#shared/views'
import { listItemView, uriFor } from '#services/views'
import { definedOnly, listProducts } from '#services/catalogue'
import { listKinds } from '#services/kinds'

/**
 * Shopping lists and their items. Items link to catalogue Products, by
 * hand or automatically when the match is obvious, so a list can be priced
 * per store (services/prices.ts) and ticked off by a parsed receipt
 * (services/trips.ts).
 */

export async function listSummaries(includeArchived = false): Promise<ShoppingListSummary[]> {
  const query = ShoppingList.query()
    .select('shopping_lists.*')
    .select(
      db.raw(
        '(SELECT COUNT(*) FROM list_items WHERE shopping_list_id = shopping_lists.id) AS item_count'
      ),
      db.raw(
        '(SELECT COUNT(*) FROM list_items WHERE shopping_list_id = shopping_lists.id AND checked = 0) AS open_count'
      )
    )
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc')
  if (!includeArchived) query.where('archived', false)
  const lists = await query
  return lists.map((l) => ({
    id: l.id,
    uri: uriFor('list', l.id),
    name: l.name,
    archived: Boolean(l.archived),
    itemCount: Number(l.$extras.item_count),
    openCount: Number(l.$extras.open_count),
  }))
}

export async function getShoppingList(id: number): Promise<ShoppingListView> {
  const list = await ShoppingList.findOrFail(id)
  const items = await ListItem.query()
    .where('shopping_list_id', id)
    .preload('product')
    .preload('kind')
    .orderBy('checked')
    .orderBy('created_at')
    .orderBy('id')
  return {
    id: list.id,
    uri: uriFor('list', list.id),
    name: list.name,
    archived: Boolean(list.archived),
    items: items.map(listItemView),
  }
}

export async function createShoppingList(name: string, items: string[] = []) {
  const list = await ShoppingList.create({ name, archived: false })
  for (const text of items) await addListItem(list.id, { text })
  return getShoppingList(list.id)
}

export async function updateShoppingList(id: number, input: { name?: string; archived?: boolean }) {
  const list = await ShoppingList.findOrFail(id)
  list.merge(definedOnly(input))
  await list.save()
  return getShoppingList(id)
}

export async function deleteShoppingList(id: number) {
  const list = await ShoppingList.findOrFail(id)
  await list.delete()
}

export interface ListItemInput {
  text: string
  /** This product */
  productId?: number | null
  /** Or any product of this kind */
  kindId?: number | null
  quantity?: number | null
  note?: string | null
}

/**
 * Add an item. Unless told what it is, it is linked to a kind whose name
 * matches obviously (any brand will do), else to an obvious product.
 */
export async function addListItem(listId: number, input: ListItemInput): Promise<ListItemView> {
  await ShoppingList.findOrFail(listId)
  let productId = input.productId ?? null
  let kindId = productId === null ? (input.kindId ?? null) : null
  if (productId === null && kindId === null) {
    const [kind] = await listKinds(input.text)
    if (kind && (kind.score ?? 0) >= AUTO_LINK_SCORE) kindId = kind.id
    else {
      const [best] = await listProducts(input.text)
      if (best && (best.score ?? 0) >= AUTO_LINK_SCORE) productId = best.id
    }
  }
  const item = await ListItem.create({
    shoppingListId: listId,
    productId,
    kindId,
    text: input.text,
    quantity: input.quantity ?? null,
    note: input.note ?? null,
    checked: false,
  })
  await item.load('product')
  await item.load('kind')
  return listItemView(item)
}

export async function updateListItem(
  id: number,
  input: Partial<ListItemInput> & { checked?: boolean }
): Promise<ListItemView> {
  const item = await ListItem.findOrFail(id)
  item.merge(definedOnly(input))
  // A product or a kind: naming one clears the other
  if (input.productId) item.kindId = null
  else if (input.kindId) item.productId = null
  await item.save()
  await item.load('product')
  await item.load('kind')
  return listItemView(item)
}

export async function deleteListItem(id: number) {
  const item = await ListItem.findOrFail(id)
  await item.delete()
}

/** Remove the items already bought */
export async function clearChecked(listId: number) {
  await ShoppingList.findOrFail(listId)
  await ListItem.query().where('shopping_list_id', listId).where('checked', true).delete()
}

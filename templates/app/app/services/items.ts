import { linkFor, type Actor, type LinkSummary } from '@household/kit'
import env from '#start/env'
import Item from '#models/item'
import type { ItemView } from '#shared/views'

/** The template's example service: business rules live here, not in controllers or tools */

const APP_ID = () => env.get('HOUSEHOLD_APP_ID')

export function itemView(item: Item): ItemView {
  return {
    id: item.id,
    uri: linkFor(APP_ID(), 'item', item.id),
    title: item.title,
    notes: item.notes,
    createdBy: item.createdBy,
    createdAt: item.createdAt.toISO()!,
  }
}

export async function listItems(): Promise<ItemView[]> {
  const items = await Item.query().orderBy('created_at', 'desc').orderBy('id', 'desc')
  return items.map(itemView)
}

export async function addItem(input: { title: string; notes?: string | null }, actor: Actor) {
  const item = await Item.create({
    title: input.title.trim(),
    notes: input.notes?.trim() || null,
    createdBy: actor.personId,
  })
  return itemView(item)
}

export async function deleteItem(id: number) {
  const item = await Item.findOrFail(id)
  await item.delete()
}

/** An item as a link summary (standard, section 4) */
export async function summarizeItem(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const item = await Item.find(Number(id))
  if (!item) return null
  const view = itemView(item)
  return {
    uri: view.uri,
    type: 'item',
    title: view.title,
    summary: view.notes,
    date: item.createdAt.toISODate(),
    people: view.createdBy ? [view.createdBy] : [],
    url: `${env.get('APP_URL')}/items/${item.id}`,
  }
}

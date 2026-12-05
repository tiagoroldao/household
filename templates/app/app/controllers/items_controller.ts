import type { HttpContext } from '@adonisjs/core/http'
import { addItem, deleteItem, itemView, listItems } from '#services/items'
import { itemValidator } from '#validators/items'
import Item from '#models/item'

export default class ItemsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('items/index', { items: await listItems() })
  }

  async show({ inertia, params }: HttpContext) {
    return inertia.render('items/show', { item: itemView(await Item.findOrFail(params.id)) })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const input = await request.validateUsing(itemValidator)
    await addItem(input, actor!)
    session.flash('success', 'Added')
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await deleteItem(Number(params.id))
    session.flash('success', 'Deleted')
    return response.redirect().toRoute('items.index')
  }
}

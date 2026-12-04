import type { HttpContext } from '@adonisjs/core/http'
import { shoppingListValidator, updateShoppingListValidator } from '#validators/shopping_list'
import {
  clearChecked,
  createShoppingList,
  deleteShoppingList,
  getShoppingList,
  listSummaries,
  updateShoppingList,
} from '#services/shopping_lists'
import { compareStoresForList } from '#services/prices'

export default class ShoppingListsController {
  async index({ inertia, request }: HttpContext) {
    const showArchived = request.input('archived') === '1'
    return inertia.render('lists/index', { lists: await listSummaries(showArchived), showArchived })
  }

  async store({ request, response }: HttpContext) {
    const { name } = await request.validateUsing(shoppingListValidator)
    const list = await createShoppingList(name)
    response.redirect().toRoute('shopping_lists.show', { id: list.id })
  }

  async show({ inertia, params }: HttpContext) {
    const list = await getShoppingList(params.id)
    return inertia.render('lists/show', {
      list,
      // "Where is it cheapest?": loaded only when asked for (a partial reload)
      comparison: inertia.optional(() => compareStoresForList(list.id)),
    })
  }

  async update({ request, params, response }: HttpContext) {
    await updateShoppingList(params.id, await request.validateUsing(updateShoppingListValidator))
    response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await deleteShoppingList(params.id)
    session.flash('success', 'List deleted')
    response.redirect().toRoute('shopping_lists.index')
  }

  async clearChecked({ params, response }: HttpContext) {
    await clearChecked(params.id)
    response.redirect().back()
  }
}

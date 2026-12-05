import type { HttpContext } from '@adonisjs/core/http'
import { listItemValidator, updateListItemValidator } from '#validators/shopping_list'
import { addListItem, deleteListItem, updateListItem } from '#services/shopping_lists'

export default class ListItemsController {
  async store({ request, params, response }: HttpContext) {
    await addListItem(params.id, await request.validateUsing(listItemValidator))
    response.redirect().back()
  }

  async update({ request, params, response }: HttpContext) {
    await updateListItem(params.id, await request.validateUsing(updateListItemValidator))
    response.redirect().back()
  }

  async destroy({ params, response }: HttpContext) {
    await deleteListItem(params.id)
    response.redirect().back()
  }
}

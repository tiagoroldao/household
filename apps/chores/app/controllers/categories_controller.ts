import type { HttpContext } from '@adonisjs/core/http'
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '#services/categories'
import { categoryValidator } from '#validators/chores'

export default class CategoriesController {
  async index({ inertia }: HttpContext) {
    return inertia.render('categories/index', { categories: await listCategories() })
  }

  async store({ request, response, session }: HttpContext) {
    const { name } = await request.validateUsing(categoryValidator)
    const category = await createCategory(name)
    session.flash('success', `Added ${category.name}`)
    return response.redirect().back()
  }

  async update({ request, response, session, params }: HttpContext) {
    const { name } = await request.validateUsing(categoryValidator)
    const category = await renameCategory(Number(params.id), name)
    session.flash('success', `Renamed to ${category.name}`)
    return response.redirect().back()
  }

  async destroy({ response, session, params }: HttpContext) {
    const { deleted, uncategorised } = await deleteCategory(Number(params.id))
    const left =
      uncategorised === 0
        ? ''
        : uncategorised === 1
          ? '; 1 chore is now uncategorised'
          : `; ${uncategorised} chores are now uncategorised`
    session.flash('success', `Deleted ${deleted.name}${left}`)
    return response.redirect().toRoute('categories.index')
  }
}

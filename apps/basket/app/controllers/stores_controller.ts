import type { HttpContext } from '@adonisjs/core/http'
import { storeValidator } from '#validators/catalogue'
import { createStore, listStores, updateStore } from '#services/catalogue'

export default class StoresController {
  async index({ inertia }: HttpContext) {
    return inertia.render('stores/index', { stores: await listStores() })
  }

  async store({ request, response }: HttpContext) {
    await createStore(await request.validateUsing(storeValidator))
    response.redirect().back()
  }

  async update({ request, params, response }: HttpContext) {
    await updateStore(params.id, await request.validateUsing(storeValidator))
    response.redirect().back()
  }
}

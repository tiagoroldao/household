import type { HttpContext } from '@adonisjs/core/http'
import { kindValidator } from '#validators/catalogue'
import { createKind, listKinds, updateKind } from '#services/kinds'
import { kindPrices } from '#services/prices'

export default class KindsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('kinds/index', { kinds: await listKinds() })
  }

  async show({ inertia, params }: HttpContext) {
    return inertia.render('kinds/show', { prices: await kindPrices(Number(params.id)) })
  }

  async store({ request, response }: HttpContext) {
    const kind = await createKind(await request.validateUsing(kindValidator))
    response.redirect().toRoute('kinds.show', { id: kind.id })
  }

  async update({ request, params, response }: HttpContext) {
    await updateKind(Number(params.id), await request.validateUsing(kindValidator))
    response.redirect().back()
  }
}

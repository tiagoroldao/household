import type { HttpContext } from '@adonisjs/core/http'
import { kindValidator } from '#validators/catalogue'
import {
  createKind,
  listKindMerges,
  listKinds,
  mergeKinds,
  unmergeKind,
  updateKind,
} from '#services/kinds'
import { kindPrices } from '#services/prices'

export default class KindsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('kinds/index', { kinds: await listKinds() })
  }

  async show({ inertia, params }: HttpContext) {
    const prices = await kindPrices(Number(params.id))
    const kinds = await listKinds()
    return inertia.render('kinds/show', {
      prices,
      merges: await listKindMerges(prices.kind.id),
      /** Kinds that could be merged into this one: same basis */
      others: kinds.filter((k) => k.id !== prices.kind.id && k.basis === prices.kind.basis),
    })
  }

  async merge({ params, response, session }: HttpContext) {
    await mergeKinds(Number(params.id), Number(params.fromId))
    session.flash('success', 'Kinds merged')
    response.redirect().toRoute('kinds.show', { id: params.id })
  }

  async unmerge({ params, response, session }: HttpContext) {
    const kind = await unmergeKind(Number(params.mergeId))
    session.flash('success', `${kind.name} is a kind again`)
    response.redirect().toRoute('kinds.show', { id: kind.id })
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

import type { HttpContext } from '@adonisjs/core/http'
import { listApps } from '#services/apps'
import { listConnections, revokeConnection } from '#services/grants'
import { createPersonalToken, listPersonalTokens, revokePersonalToken } from '#services/tokens'
import { personalTokenValidator } from '#validators/account'

/** A member's connected clients and personal tokens: what can act for them, where */
export default class AccessController {
  async index({ inertia, auth }: HttpContext) {
    const account = auth.user!
    return inertia.render('access/index', {
      apps: await listApps(),
      tokens: await listPersonalTokens(account),
      connections: await listConnections(String(account.id)),
    })
  }

  async storeToken({ request, response, session, auth }: HttpContext) {
    const input = await request.validateUsing(personalTokenValidator)
    const { token, record } = await createPersonalToken(auth.user!, input)
    session.flash('secret', { label: `Token "${record.name}"`, value: token })
    return response.redirect().back()
  }

  async destroyToken({ params, response, session, auth }: HttpContext) {
    await revokePersonalToken(auth.user!, Number(params.id))
    session.flash('success', 'Token revoked')
    return response.redirect().back()
  }

  async destroyConnection({ params, response, session, auth }: HttpContext) {
    await revokeConnection(String(auth.user!.id), params.id)
    session.flash('success', 'Disconnected')
    return response.redirect().back()
  }
}

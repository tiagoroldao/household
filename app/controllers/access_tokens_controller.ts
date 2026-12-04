import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { accessTokenValidator } from '#validators/account'

/**
 * A member's tokens for MCP clients. A new token's secret is shown once,
 * through the flash; only its hash is stored.
 */
export default class AccessTokensController {
  async store({ request, auth, response, session }: HttpContext) {
    const { name } = await request.validateUsing(accessTokenValidator)
    const token = await User.accessTokens.create(auth.getUserOrFail(), ['*'], { name })
    session.flash('newToken', token.value!.release())
    response.redirect().back()
  }

  async destroy({ params, auth, response, session }: HttpContext) {
    await User.accessTokens.delete(auth.getUserOrFail(), params.id)
    session.flash('success', 'Token revoked')
    response.redirect().back()
  }
}

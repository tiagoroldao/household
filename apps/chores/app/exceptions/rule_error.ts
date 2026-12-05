import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * A request a chore rule refuses (completing an archived chore, an unknown
 * person). MCP tools return its message as a tool error; pages show it as
 * a flash message on the page the member came from.
 */
export default class RuleError extends Exception {
  static status = 422
  static code = 'E_CHORE_RULE'

  async handle(error: this, ctx: HttpContext) {
    ctx.session.flash('error', error.message)
    return ctx.response.redirect().back()
  }
}

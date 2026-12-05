import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import env from '#start/env'

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  /**
   * Props every page receives. A page may render before the session or
   * auth middleware ran (a 404, for one), so the context may be partial.
   */
  share(ctx: HttpContext) {
    const { auth } = ctx as Partial<HttpContext>
    const account = auth?.user
    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      household: ctx.inertia.always(env.get('HOUSEHOLD_NAME') ?? 'Household'),
      member: ctx.inertia.always(
        account ? { id: account.id, email: account.email, isAdmin: !!account.isAdmin } : null
      ),
    }
  }

  /**
   * Flash data travels outside props and is stripped from history, so it
   * never shows again when navigating back.
   */
  flash(ctx: HttpContext) {
    const { session } = ctx as Partial<HttpContext>
    const success: string | undefined = session?.flashMessages.get('success')
    const error: string | undefined = session?.flashMessages.get('error')
    // A secret shown once: a new personal token, or a new app's client secret
    const secret: { label: string; value: string } | undefined =
      session?.flashMessages.get('secret')
    return { success, error, secret }
  }

  async handle(ctx: HttpContext, next: NextFn) {
    await this.init(ctx)
    const output = await next()
    this.dispose(ctx)
    return output
  }
}

declare module '@adonisjs/inertia/types' {
  type MiddlewareSharedProps = InferSharedProps<InertiaMiddleware>
  export interface SharedProps extends MiddlewareSharedProps {}
}

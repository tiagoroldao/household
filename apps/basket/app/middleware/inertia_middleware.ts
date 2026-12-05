import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import BaseInertiaMiddleware from '@adonisjs/inertia/inertia_middleware'
import { householdConfig } from '@household/kit'
import { sessionMember } from '@household/kit/adonis'

export default class InertiaMiddleware extends BaseInertiaMiddleware {
  /**
   * Props every page receives. A page may render before the session
   * middleware ran (a 404, for one), so the context may be partial.
   */
  share(ctx: HttpContext) {
    const member = ctx.session ? sessionMember(ctx) : null
    return {
      errors: ctx.inertia.always(this.getValidationErrors(ctx)),
      // Signed in through the hub (@household/kit)
      member: ctx.inertia.always(member ? { name: member.name, personId: member.personId } : null),
      hubUrl: ctx.inertia.always(householdConfig().hubUrl),
      csrfToken: ctx.inertia.always(ctx.request.csrfToken as string | undefined),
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
    return { success, error }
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

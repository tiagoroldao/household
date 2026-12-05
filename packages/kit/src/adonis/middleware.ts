import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { householdConfig } from '../config.js'
import { memberActor, sessionMember } from './context.js'

/**
 * Router middleware, after the session: sets `ctx.actor` from the signed-in
 * member, if any. Apps register it globally:
 * `() => import('@household/kit/adonis/load_member_middleware')`.
 */
export class LoadMemberMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const member = sessionMember(ctx)
    if (member) ctx.actor = memberActor(member, householdConfig().appId)
    return next()
  }
}

/** Named middleware for pages: sends anyone not signed in to the hub */
export class RequireMemberMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    if (ctx.actor?.via === 'session') return next()
    const target = ctx.request.method() === 'GET' ? ctx.request.url(true) : '/'
    return ctx.response.redirect().withQs(false).toPath(`/auth/login?next=${encodeURIComponent(target)}`)
  }
}

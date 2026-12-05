import type { HttpContext } from '@adonisjs/core/http'
import type {} from '@adonisjs/session/session_middleware'
import type { Actor } from '../auth/actor.js'

declare module '@adonisjs/core/http' {
  interface HttpContext {
    /** Who is acting: set by the kit's MCP auth, or from the member's session */
    actor?: Actor
  }
}

/** A member signed in to the app's own pages, kept in its session */
export type Member = { sub: string; personId: string | null; name: string | null }

const MEMBER_KEY = 'household_member'
const ID_TOKEN_KEY = 'household_id_token'

export function sessionMember(ctx: HttpContext): Member | null {
  return (ctx.session?.get(MEMBER_KEY) as Member | undefined) ?? null
}

export function putSessionMember(ctx: HttpContext, member: Member, idToken?: string) {
  ctx.session.put(MEMBER_KEY, member)
  if (idToken) ctx.session.put(ID_TOKEN_KEY, idToken)
}

export function forgetSessionMember(ctx: HttpContext) {
  const idToken = ctx.session.get(ID_TOKEN_KEY) as string | undefined
  ctx.session.forget(MEMBER_KEY)
  ctx.session.forget(ID_TOKEN_KEY)
  return idToken
}

/** On its own pages a member may do anything in the app */
export function memberActor(member: Member, appId: string): Actor {
  return {
    sub: member.sub,
    personId: member.personId,
    name: member.name,
    scopes: [`${appId}:read`, `${appId}:write`],
    clientId: null,
    via: 'session',
  }
}

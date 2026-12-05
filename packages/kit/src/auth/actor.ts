/**
 * Who is acting on an app: a member, through a client (the app's own pages,
 * an LLM client, a script), with the scopes they were granted.
 */
export type Actor = {
  /** The member's account (token `sub`) */
  sub: string
  /** The member's person id in the hub */
  personId: string | null
  name: string | null
  scopes: string[]
  /** The OAuth client, `pat:<id>` for a personal token, null for the app's own pages */
  clientId: string | null
  via: 'token' | 'session'
}

export function canWrite(actor: Actor, appId: string) {
  return actor.scopes.includes(`${appId}:write`)
}

export function canRead(actor: Actor, appId: string) {
  return canWrite(actor, appId) || actor.scopes.includes(`${appId}:read`)
}

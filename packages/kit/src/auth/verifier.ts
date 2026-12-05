import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose'
import { householdConfig, hubClientAuth } from '../config.js'
import type { Actor } from './actor.js'

/**
 * Checks a bearer token sent to this app (standard, section 5.2): a JWT
 * access token from the hub, verified against its keys, or a personal
 * access token, checked with the hub. Null when it isn't valid here.
 */

type Key = JWTVerifyGetKey | CryptoKey
let keys: Key | undefined
let introspectOverride: ((token: string) => Promise<Actor | null>) | undefined
const introspected = new Map<string, { actor: Actor | null; until: number }>()
const INTROSPECTION_CACHE_MS = 60_000

/**
 * Verify with these keys rather than the hub's JWKS, and check personal
 * tokens with this rather than the hub: for tests, and for the hub itself.
 */
export function configureVerifier(options: {
  keys?: Key
  introspect?: (token: string) => Promise<Actor | null>
}) {
  keys = options.keys
  introspectOverride = options.introspect
  introspected.clear()
}

function hubKeys(): Key {
  keys ??= createRemoteJWKSet(new URL(`${householdConfig().hubUrl}/oidc/jwks`))
  return keys
}

function actorFrom(payload: JWTPayload & Record<string, unknown>): Actor {
  return {
    sub: String(payload.sub),
    personId: typeof payload.person === 'string' ? payload.person : null,
    name: typeof payload.name === 'string' ? payload.name : null,
    scopes: String(payload.scope ?? '')
      .split(' ')
      .filter(Boolean),
    clientId: typeof payload.client_id === 'string' ? payload.client_id : null,
    via: 'token',
  }
}

async function introspectAtHub(token: string): Promise<Actor | null> {
  const cached = introspected.get(token)
  if (cached && cached.until > Date.now()) return cached.actor
  const config = householdConfig()
  const response = await fetch(`${config.hubUrl}/api/introspect`, {
    method: 'POST',
    headers: {
      'Authorization': hubClientAuth(config),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ token }),
  })
  const body = response.ok ? ((await response.json()) as Record<string, unknown>) : {}
  const actor = body.active === true ? actorFrom(body) : null
  introspected.set(token, { actor, until: Date.now() + INTROSPECTION_CACHE_MS })
  return actor
}

export async function verifyAccessToken(token: string): Promise<Actor | null> {
  if (!token) return null
  if (token.split('.').length === 3) {
    const config = householdConfig()
    try {
      const key = hubKeys()
      const options = { issuer: config.hubUrl, audience: config.appUrl }
      const { payload } =
        typeof key === 'function'
          ? await jwtVerify(token, key, options)
          : await jwtVerify(token, key, options)
      return actorFrom(payload)
    } catch {
      return null
    }
  }
  return (introspectOverride ?? introspectAtHub)(token)
}

import { randomUUID } from 'node:crypto'
import { exportJWK, generateKeyPair, importJWK, SignJWT, type JWK } from 'jose'
import { DateTime } from 'luxon'
import SigningKey from '#models/signing_key'
import env from '#start/env'

/**
 * The hub's signing keys, made on first use and kept in the database: RS256
 * for ID tokens (every OpenID client supports it), ES256 for access tokens.
 */

let cached: Promise<{ keys: JWK[] }> | undefined

async function makeKey(alg: 'RS256' | 'ES256'): Promise<JWK> {
  const { privateKey } = await generateKeyPair(alg, { extractable: true })
  return { ...(await exportJWK(privateKey)), kid: randomUUID(), alg, use: 'sig' }
}

async function loadOrCreate() {
  const stored = await SigningKey.query().orderBy('id', 'desc').first()
  if (stored) return JSON.parse(stored.jwks) as { keys: JWK[] }
  const jwks = { keys: [await makeKey('RS256'), await makeKey('ES256')] }
  await SigningKey.create({ jwks: JSON.stringify(jwks), createdAt: DateTime.now() })
  return jwks
}

export function signingKeys() {
  cached ??= loadOrCreate().catch((error) => {
    cached = undefined
    throw error
  })
  return cached
}

/** The public half, for verifying the hub's own tokens (its MCP server) */
export async function publicKeys(): Promise<{ keys: JWK[] }> {
  const { keys } = await signingKeys()
  return {
    keys: keys.map(({ kty, crv, x, y, n, e, kid, alg, use }) => ({
      kty,
      crv,
      x,
      y,
      n,
      e,
      kid,
      alg,
      use,
    })),
  }
}

/**
 * An access token the hub issues itself, to read an app on a member's
 * behalf (resolving a link): same claims as one from the token endpoint.
 */
export async function mintAccessToken(claims: {
  sub: string
  person: string
  name: string
  audience: string
  scope: string
}) {
  const { keys } = await signingKeys()
  const jwk = keys.find((k) => k.alg === 'ES256')!
  const key = await importJWK(jwk, 'ES256')
  return new SignJWT({
    scope: claims.scope,
    person: claims.person,
    name: claims.name,
    client_id: 'hub',
  })
    .setProtectedHeader({ alg: 'ES256', kid: jwk.kid, typ: 'at+jwt' })
    .setIssuer(env.get('APP_URL'))
    .setAudience(claims.audience)
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime('2m')
    .setJti(randomUUID())
    .sign(key)
}

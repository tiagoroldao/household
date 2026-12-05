import { generateKeyPair, SignJWT } from 'jose'
import type { Actor } from './auth/actor.js'
import { configureVerifier } from './auth/verifier.js'
import { householdConfig } from './config.js'
import { setPeopleForTests, type Person } from './people.js'

/**
 * Tests without a hub: tokens signed with a local key, personal tokens and
 * people from memory. Call `fakeHub()` once in tests/bootstrap.ts.
 */

let privateKey: CryptoKey | undefined
const personalTokens = new Map<string, Actor>()

export async function fakeHub(people: Person[] = []) {
  const pair = await generateKeyPair('ES256')
  privateKey = pair.privateKey
  configureVerifier({
    keys: pair.publicKey,
    introspect: async (token) => personalTokens.get(token) ?? null,
  })
  setPeopleForTests(people)
}

export type TokenOptions = {
  sub?: string
  person?: string | null
  name?: string
  scopes?: string[]
  audience?: string
  clientId?: string
}

/** A JWT access token as the hub would issue it, for this app unless `audience` says otherwise */
export async function accessToken(options: TokenOptions = {}) {
  if (!privateKey) throw new Error('Call fakeHub() first')
  const config = householdConfig()
  return new SignJWT({
    scope: (options.scopes ?? [`${config.appId}:read`, `${config.appId}:write`]).join(' '),
    person: options.person === undefined ? 'person-1' : options.person,
    name: options.name ?? 'Test Member',
    client_id: options.clientId ?? 'test-client',
  })
    .setProtectedHeader({ alg: 'ES256' })
    .setIssuer(config.hubUrl)
    .setAudience(options.audience ?? config.appUrl)
    .setSubject(options.sub ?? 'account-1')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey)
}

/** A personal access token (`hhp_…`) the fake hub knows */
export function personalToken(options: TokenOptions = {}) {
  const config = householdConfig()
  const token = `hhp_test_${personalTokens.size + 1}`
  personalTokens.set(token, {
    sub: options.sub ?? 'account-1',
    personId: options.person === undefined ? 'person-1' : options.person,
    name: options.name ?? 'Test Member',
    scopes: options.scopes ?? [`${config.appId}:read`, `${config.appId}:write`],
    clientId: 'pat:test',
    via: 'token',
  })
  return token
}

/** Session values signing a member in, for `.withSession(memberSession())` */
export function memberSession(member: Partial<{ sub: string; personId: string; name: string }> = {}) {
  return {
    household_member: {
      sub: member.sub ?? 'account-1',
      personId: member.personId ?? 'person-1',
      name: member.name ?? 'Test Member',
    },
  }
}

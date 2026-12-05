import { createHash, randomBytes } from 'node:crypto'
import { DateTime } from 'luxon'
import type { Actor } from '@household/kit'
import Account from '#models/account'
import PersonalAccessToken from '#models/personal_access_token'
import type App from '#models/app'
import type { PersonalTokenView } from '#shared/views'

/**
 * Personal access tokens (`hhp_…`): for clients that can't do OAuth. A
 * token carries scopes across apps; each app learns only its own
 * (introspect).
 */

const PREFIX = 'hhp_'
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createPersonalToken(
  account: Account,
  input: { name: string; scopes: string[] }
) {
  const token = `${PREFIX}${randomBytes(32).toString('base64url')}`
  const record = await PersonalAccessToken.create({
    accountId: account.id,
    name: input.name.trim(),
    tokenHash: hashOf(token),
    hint: token.slice(-4),
    scopes: [...new Set(input.scopes)].sort(),
  })
  return { token, record }
}

export async function listPersonalTokens(account: Account): Promise<PersonalTokenView[]> {
  const tokens = await PersonalAccessToken.query()
    .where('accountId', account.id)
    .orderBy('createdAt', 'desc')
  return tokens.map((t) => ({
    id: t.id,
    name: t.name,
    hint: t.hint,
    scopes: t.scopes,
    lastUsedAt: t.lastUsedAt?.toISO() ?? null,
    createdAt: t.createdAt.toISO()!,
  }))
}

export async function revokePersonalToken(account: Account, id: number) {
  await PersonalAccessToken.query().where('accountId', account.id).where('id', id).delete()
}

async function findActive(token: string) {
  if (!token.startsWith(PREFIX)) return null
  const record = await PersonalAccessToken.findBy('tokenHash', hashOf(token))
  if (!record || (record.expiresAt && record.expiresAt < DateTime.now())) return null
  const account = await Account.find(record.accountId)
  if (!account) return null
  await account.load('person')
  record.lastUsedAt = DateTime.now()
  await record.save()
  return { record, account }
}

function actorFor(
  found: { record: PersonalAccessToken; account: Account },
  scopes: string[]
): Actor {
  return {
    sub: String(found.account.id),
    personId: found.account.person.id,
    name: found.account.person.name,
    scopes,
    clientId: `pat:${found.record.id}`,
    via: 'token',
  }
}

/**
 * RFC 7662 introspection, for one app: active only when the token has one of
 * that app's scopes, and showing only those.
 */
export async function introspectFor(app: App, token: string) {
  const found = await findActive(token)
  const scopes = found?.record.scopes.filter((s) => s.startsWith(`${app.id}:`)) ?? []
  if (!found || !scopes.length) return { active: false }
  const actor = actorFor(found, scopes)
  return {
    active: true,
    sub: actor.sub,
    person: actor.personId,
    name: actor.name,
    scope: scopes.join(' '),
    client_id: actor.clientId,
    token_type: 'Bearer',
  }
}

/** A personal token used on the hub itself (its MCP server) */
export async function hubActorForToken(token: string): Promise<Actor | null> {
  const found = await findActive(token)
  return found ? actorFor(found, found.record.scopes) : null
}

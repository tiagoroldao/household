import { randomBytes } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import encryption from '@adonisjs/core/services/encryption'
import type Account from '#models/account'
import Client from '#models/client'
import type { ClientView } from '#shared/views'

/**
 * MCP clients an admin registered (clients don't register themselves:
 * docs/adr/0002). Each gets an id, and a secret unless it's public; the
 * member still signs in and consents.
 */

export type AuthMethod = 'client_secret_basic' | 'client_secret_post' | 'none'

/** Redirect URIs of well-known clients, offered when registering */
export const KNOWN_REDIRECTS = {
  'claude.ai': 'https://claude.ai/api/mcp/auth_callback',
  'Claude Code': 'http://localhost:33418/callback',
}

export async function registerClient(
  admin: Account | null,
  input: { name: string; redirectUris: string[]; authMethod: AuthMethod }
) {
  const id = `client_${randomBytes(9).toString('base64url')}`
  // No redirect URIs: the first sign-in asks an admin to allow the one it uses
  const secret = input.authMethod === 'none' ? null : randomBytes(32).toString('base64url')
  const client = await Client.create({
    id,
    name: input.name.trim(),
    redirectUris: normalizeRedirects(input.redirectUris),
    authMethod: input.authMethod,
    clientSecret: secret ? encryption.encrypt(secret) : null,
    createdBy: admin?.id ?? null,
  })
  return { client, secret }
}

function normalizeRedirects(uris: string[]) {
  return [...new Set(uris.map((u) => u.trim()).filter(Boolean))]
}

/** A redirect URI an admin may allow: absolute, and not a script or a file */
export function acceptableRedirect(uri: string) {
  if (!URL.canParse(uri)) return false
  return !['javascript:', 'data:', 'file:', 'blob:'].includes(new URL(uri).protocol)
}

export class ClientError extends Error {}

/** Rename a client, or change where it may send members back */
export async function updateClient(id: string, input: { name: string; redirectUris: string[] }) {
  const client = await Client.findOrFail(id)
  client.name = input.name.trim()
  client.redirectUris = normalizeRedirects(input.redirectUris)
  await client.save()
  return client
}

/**
 * A client with no redirect URI yet learns its first one: the admin saw the
 * sign-in it started and allowed where it comes back to. Once it has one,
 * changes go through editing the client.
 */
export async function learningClient(id: string) {
  const client = await Client.find(id)
  return client && client.redirectUris.length === 0 ? client : null
}

export async function allowRedirect(id: string, uri: string) {
  const client = await learningClient(id)
  if (!client) throw new ClientError('This client already has its redirect URIs: edit it instead')
  if (!acceptableRedirect(uri)) throw new ClientError(`"${uri}" can't be a redirect URI`)
  client.redirectUris = [uri]
  await client.save()
  return client
}

/** oidc-provider's view of a registered client (app/oidc/adapter.ts) */
export function clientMetadata(client: Client) {
  const loopback =
    client.redirectUris.length > 0 &&
    client.redirectUris.every((u) => /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(u))
  return {
    client_id: client.id,
    client_name: client.name,
    ...(client.clientSecret
      ? { client_secret: encryption.decrypt<string>(client.clientSecret) ?? '' }
      : {}),
    redirect_uris: client.redirectUris,
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: client.authMethod,
    // Desktop and CLI clients come back to a loopback address
    application_type: loopback ? 'native' : 'web',
  }
}

export async function listClients(): Promise<ClientView[]> {
  const clients = await Client.query().orderBy('name')
  return clients.map((c) => ({
    id: c.id,
    name: c.name,
    redirectUris: c.redirectUris,
    authMethod: c.authMethod as AuthMethod,
    createdAt: c.createdAt.toISO()!,
  }))
}

/** Remove a client, with every grant and token it holds */
export async function removeClient(id: string) {
  const grants = await db
    .from('oidc_payloads')
    .where('type', 'Grant')
    .whereRaw(`json_extract(payload, '$.clientId') = ?`, [id])
    .select('id')
  for (const grant of grants) {
    await db.from('oidc_payloads').where('grant_id', grant.id).delete()
  }
  await db.from('oidc_payloads').whereRaw(`json_extract(payload, '$.clientId') = ?`, [id]).delete()
  await Client.query().where('id', id).delete()
}

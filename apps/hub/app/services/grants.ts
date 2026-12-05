import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import App from '#models/app'
import { appForResource, isHubResource } from '#services/apps'
import type { ConnectionView } from '#shared/views'

/**
 * Grants: what each client a member let in may do (oidc-provider's Grant,
 * kept in oidc_payloads). Members review and revoke them in the hub.
 */

type GrantPayload = {
  accountId: string
  clientId: string
  resources?: Record<string, string>
  iat?: number
}

async function grantsOf(accountId: string) {
  const rows = await db.from('oidc_payloads').where({ type: 'Grant', account_id: accountId })
  return rows.map((row) => ({
    id: row.id as string,
    payload: JSON.parse(row.payload) as GrantPayload,
  }))
}

async function clientName(clientId: string) {
  const app = await App.find(clientId)
  if (app) return app.name
  const row = await db.from('oidc_payloads').where({ type: 'Client', id: clientId }).first()
  return row ? ((JSON.parse(row.payload).client_name as string | undefined) ?? clientId) : clientId
}

/** Scopes a grant holds per app id ('hub' for the hub's own) */
async function accessOf(payload: GrantPayload) {
  const access: Record<string, string[]> = {}
  for (const [resource, scope] of Object.entries(payload.resources ?? {})) {
    const app = isHubResource(resource) ? null : await appForResource(resource)
    const id = isHubResource(resource) ? 'hub' : app?.id
    if (!id) continue
    access[id] = [...new Set([...(access[id] ?? []), ...scope.split(' ').filter(Boolean)])]
  }
  return access
}

/** Clients other than the household's own apps */
export async function listConnections(accountId: string): Promise<ConnectionView[]> {
  const apps = await App.all()
  const names = Object.fromEntries([['hub', 'Household'], ...apps.map((a) => [a.id, a.name])])
  const views: ConnectionView[] = []
  for (const { id, payload } of await grantsOf(accountId)) {
    if (apps.some((a) => a.id === payload.clientId)) continue
    const access = await accessOf(payload)
    views.push({
      grantId: id,
      clientId: payload.clientId,
      clientName: await clientName(payload.clientId),
      access: Object.entries(access).map(([app, scopes]) => ({
        app,
        appName: names[app] ?? app,
        scopes,
      })),
      grantedAt: payload.iat ? DateTime.fromSeconds(payload.iat).toISO() : null,
    })
  }
  return views
}

/**
 * Revoke a grant and every token issued under it. An access token already
 * issued (a JWT) stays valid until it expires, within the hour.
 */
export async function revokeConnection(accountId: string, grantId: string) {
  const grant = await db
    .from('oidc_payloads')
    .where({ type: 'Grant', id: grantId, account_id: accountId })
    .first()
  if (!grant) return
  await db.from('oidc_payloads').where('grant_id', grantId).delete()
  await db.from('oidc_payloads').where({ type: 'Grant', id: grantId }).delete()
}

/** May this OAuth client read this app for this account? */
export async function clientMayRead(accountId: string, clientId: string, appId: string) {
  for (const { payload } of await grantsOf(accountId)) {
    if (payload.clientId !== clientId) continue
    const access = await accessOf(payload)
    const scopes = access[appId] ?? []
    if (scopes.includes(`${appId}:read`) || scopes.includes(`${appId}:write`)) return true
  }
  return false
}

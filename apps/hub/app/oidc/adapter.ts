import db from '@adonisjs/lucid/services/db'
import type { Adapter, AdapterPayload } from 'oidc-provider'
import { DateTime } from 'luxon'
import App from '#models/app'
import Client from '#models/client'
import { clientMetadata } from '#services/clients'
import { appSecret } from '#services/apps'

/**
 * oidc-provider's storage in SQLite: one row per stored thing (session,
 * grant, code, refresh token, registered client…), its payload as JSON.
 * Clients are the registered apps (confidential clients whose id is the
 * app's id) and the clients an admin registered (`clients`): none
 * registers itself.
 */

type Payload = AdapterPayload
const TABLE = 'oidc_payloads'
const sqlTime = (date: DateTime) => date.toUTC().toFormat('yyyy-LL-dd HH:mm:ss')

export function appClientMetadata(app: App) {
  return {
    'client_id': app.id,
    'client_secret': appSecret(app),
    'client_name': app.name,
    'redirect_uris': [`${app.url}/auth/callback`],
    'post_logout_redirect_uris': [app.url],
    'grant_types': ['authorization_code'],
    'response_types': ['code'],
    'token_endpoint_auth_method': 'client_secret_basic',
    // Marks first-party clients: they skip the consent screen
    'urn:household:app': true,
  }
}

export default class SqliteAdapter implements Adapter {
  constructor(private model: string) {}

  async upsert(id: string, payload: Payload, expiresIn?: number) {
    const row = {
      id,
      type: this.model,
      payload: JSON.stringify(payload),
      grant_id: payload.grantId ?? null,
      user_code: payload.userCode ?? null,
      uid: payload.uid ?? null,
      account_id: payload.accountId ?? null,
      expires_at: expiresIn ? sqlTime(DateTime.now().plus({ seconds: expiresIn })) : null,
    }
    await db.table(TABLE).insert(row).onConflict(['id', 'type']).merge()
  }

  private async findWhere(column: string, value: string): Promise<Payload | undefined> {
    const row = await db
      .from(TABLE)
      .where('type', this.model)
      .where(column, value)
      .where((q) => q.whereNull('expires_at').orWhere('expires_at', '>', sqlTime(DateTime.now())))
      .first()
    if (!row) return undefined
    const payload = JSON.parse(row.payload)
    return row.consumed_at ? { ...payload, consumed: true } : payload
  }

  async find(id: string): Promise<Payload | undefined> {
    if (this.model === 'Client') {
      const app = await App.find(id)
      if (app) return appClientMetadata(app) as Payload
      const client = await Client.find(id)
      return client ? (clientMetadata(client) as Payload) : undefined
    }
    return this.findWhere('id', id)
  }

  async findByUid(uid: string) {
    return this.findWhere('uid', uid)
  }

  async findByUserCode(userCode: string) {
    return this.findWhere('user_code', userCode)
  }

  async consume(id: string) {
    await db
      .from(TABLE)
      .where({ id, type: this.model })
      .update({ consumed_at: sqlTime(DateTime.now()) })
  }

  async destroy(id: string) {
    await db.from(TABLE).where({ id, type: this.model }).delete()
  }

  async revokeByGrantId(grantId: string) {
    await db.from(TABLE).where('grant_id', grantId).delete()
  }
}

/** Expired rows go: called at boot and now and then */
export async function pruneExpired() {
  await db
    .from(TABLE)
    .whereNotNull('expires_at')
    .where('expires_at', '<', sqlTime(DateTime.now()))
    .delete()
}

import * as querystring from 'node:querystring'
import db from '@adonisjs/lucid/services/db'
import type Provider from 'oidc-provider'
import { appForResource } from '#services/apps'

/**
 * One resource indicator per app, whatever URL a client names it by.
 *
 * MCP clients name an app by its origin (the protected resource metadata),
 * by its MCP endpoint (`…/mcp`), or by both at different steps, and
 * oidc-provider matches a refresh request's resource to its token's
 * exactly: a client that connected with `…/mcp` and refreshes with the
 * origin is refused, and its connection dies with its first access token.
 * Every app has one audience anyway (getResourceServerInfo), so before the
 * provider reads a request, an app's resource becomes the app's URL; a
 * refresh keeps the spelling its token was issued with.
 */

/** The provider's endpoints that read a resource indicator */
export const RESOURCE_PATHS = new Set(['/oidc/auth', '/oidc/request', '/oidc/token'])

const LIMIT = 56 * 1024

type Params = querystring.ParsedUrlQuery
/** A request as the provider's own middleware sees it (Koa's) */
type Context = Parameters<Parameters<Provider['use']>[0]>[0]

async function appOf(resource: string) {
  const app = await appForResource(resource)
  return app ?? undefined
}

async function canonical(resource: string) {
  const app = await appOf(resource)
  return app?.url ?? resource
}

/** The resource a stored refresh token was issued for */
async function refreshTokenResource(token: string) {
  const row = await db.from('oidc_payloads').where({ type: 'RefreshToken', id: token }).first()
  if (!row) return undefined
  const resource = JSON.parse(row.payload).resource
  return typeof resource === 'string' ? resource : undefined
}

async function rewrite(params: Params) {
  const { resource } = params
  if (resource === undefined) return false
  const requested = Array.isArray(resource) ? resource : [resource]
  const issued =
    params.grant_type === 'refresh_token' && typeof params.refresh_token === 'string'
      ? await refreshTokenResource(params.refresh_token)
      : undefined
  const issuedApp = issued ? await appOf(issued) : undefined
  const mapped = await Promise.all(
    requested.map(async (r) => {
      const app = await appOf(r)
      return issued && issuedApp && app?.id === issuedApp.id ? issued : canonical(r)
    })
  )
  if (mapped.every((r, i) => r === requested[i])) return false
  params.resource = Array.isArray(resource) ? mapped : mapped[0]
  return true
}

async function readForm(ctx: Context) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of ctx.req) {
    size += chunk.length
    if (size > LIMIT) ctx.throw(413, 'request entity too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString()
}

export async function canonicalResources(ctx: Context) {
  if (!RESOURCE_PATHS.has(ctx.path)) return
  if (ctx.method === 'GET') {
    const query = { ...ctx.query }
    if (await rewrite(query)) ctx.query = query
    return
  }
  if (ctx.method !== 'POST' || !ctx.is('application/x-www-form-urlencoded')) return
  // The provider reads the body itself; once read here, it takes it from req.body
  // (and warns once per process that a body was parsed before it)
  const body = querystring.parse(await readForm(ctx))
  await rewrite(body)
  ;(ctx.req as typeof ctx.req & { body?: string }).body = querystring.stringify(body)
}

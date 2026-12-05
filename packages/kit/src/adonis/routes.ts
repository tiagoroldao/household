import type { HttpContext, Router } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type { HouseholdApp } from '../app.js'
import { canRead } from '../auth/actor.js'
import { verifyAccessToken } from '../auth/verifier.js'
import { householdConfig } from '../config.js'
import { parseLink } from '../links.js'
import { callback, login, logout } from './web_auth.js'

/**
 * The routes the standard asks of every app: manifest, protected resource
 * metadata, MCP, link summaries, and sign-in through the hub. Call from
 * start/routes.ts: `householdRoutes(router, household)`. Exempt `/mcp*` and
 * `/links/*` from CSRF (config/shield.ts): they take bearer tokens, not
 * cookies.
 */
export function householdRoutes(
  router: Router,
  app: HouseholdApp,
  /** The hub has its own sign-in and no manifest of its own */
  options: { webAuth?: boolean; manifest?: boolean } = {}
) {
  const metadataPath = '/.well-known/oauth-protected-resource'

  if (options.manifest !== false) {
    router.get('/.well-known/household-app.json', ({ response }) => response.json(app.manifest()))
  }

  const metadata = ({ response }: HttpContext) => {
    const config = householdConfig()
    return response.json({
      resource: config.appUrl,
      authorization_servers: [config.hubUrl],
      scopes_supported: [`${config.appId}:read`, `${config.appId}:write`],
      bearer_methods_supported: ['header'],
      resource_name: app.definition.name,
    })
  }
  router.get(metadataPath, metadata)
  router.get(`${metadataPath}/mcp`, metadata)

  /** A bearer token for this app with at least read access, or a 401/403 */
  const bearer = async (ctx: HttpContext, next: NextFn) => {
    const config = householdConfig()
    const header = ctx.request.header('authorization') ?? ''
    const token = ctx.params.token ?? (header.startsWith('Bearer ') ? header.slice(7).trim() : '')
    const actor = token ? await verifyAccessToken(token) : null
    const challenge = `Bearer resource_metadata="${config.appUrl}${metadataPath}"`
    if (!actor) {
      return ctx.response
        .status(401)
        .header('WWW-Authenticate', challenge)
        .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null })
    }
    if (!canRead(actor, config.appId)) {
      return ctx.response
        .status(403)
        .header(
          'WWW-Authenticate',
          `${challenge}, error="insufficient_scope", scope="${config.appId}:read"`
        )
        .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Forbidden' }, id: null })
    }
    ctx.actor = actor
    return next()
  }

  const mcp = (ctx: HttpContext) => serveMcp(ctx, app)
  router.any('/mcp', mcp).use(bearer)
  router.any('/mcp/:token', mcp).use(bearer)

  /** Link summaries for programs (bearer) and for the app's own pages (session) */
  router
    .get('/links/summary', async (ctx) => {
      const link = parseLink(String(ctx.request.input('uri') ?? ''))
      const type = link && link.app === app.id ? app.definition.links[link.type] : undefined
      const summary = type && ctx.actor ? await type.summarize(link!.id, ctx.actor) : null
      if (!summary) return ctx.response.notFound({ error: 'No such record' })
      return summary
    })
    .use((ctx, next) => (ctx.actor ? next() : bearer(ctx, next)))

  if (options.webAuth !== false) {
    router.get('/auth/login', login)
    router.get('/auth/callback', callback)
    router.post('/auth/logout', logout)
  }
}

/**
 * Streamable HTTP, stateless: a fresh server per request, JSON responses,
 * no SSE.
 */
export async function serveMcp(ctx: HttpContext, app: HouseholdApp) {
  const { request, response } = ctx
  if (request.method() !== 'POST') {
    return response
      .status(405)
      .header('Allow', 'POST')
      .json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null })
  }
  const server = app.mcpServer(ctx.actor!)
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  // The transport writes to the raw Node response itself
  const res = response.response
  const closed = new Promise<void>((resolve) => res.once('close', () => resolve()))
  try {
    await server.connect(transport)
    await transport.handleRequest(request.request, res, request.body())
    if (!res.writableEnded) await closed
  } finally {
    await transport.close()
    await server.close()
  }
}

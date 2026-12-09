import type { HttpContext, Router } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type { HouseholdApp } from '../app.js'
import { canRead } from '../auth/actor.js'
import { verifyAccessToken } from '../auth/verifier.js'
import { householdConfig } from '../config.js'
import { parseLink } from '../links.js'
import { withoutRefusedNulls } from '../mcp.js'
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

  /**
   * RFC 9728: the document at `…/oauth-protected-resource/mcp` describes
   * `<app>/mcp`. MCP clients name the app by the URL they found here, so
   * each answers its own; the hub takes either as the app (one audience).
   */
  const metadata = ({ request, response }: HttpContext) => {
    const config = householdConfig()
    const path = request.url().slice(metadataPath.length)
    return response.json({
      resource: `${config.appUrl}${path}`,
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
    const described = ctx.request.url().startsWith('/mcp') ? '/mcp' : ''
    const challenge = `Bearer resource_metadata="${config.appUrl}${metadataPath}${described}"`
    if (!actor) {
      note(ctx, { refused: token ? 'token not valid here' : 'no token' })
      return ctx.response
        .status(401)
        .header('WWW-Authenticate', challenge)
        .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null })
    }
    if (!canRead(actor, config.appId)) {
      note(ctx, { refused: `no ${config.appId}:read scope`, client: actor.clientId })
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
  router.any('/mcp', mcp).use(logMcp).use(bearer)
  router.any('/mcp/:token', mcp).use(logMcp).use(bearer)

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
 * One log line per MCP request, to see what a client sends and what it
 * gets back: methods, tool names, status, errors, timing, user agent.
 * Never arguments or results (a private app's data), nor the URL (a
 * personal token may be its last segment).
 */
type McpNote = {
  refused?: string
  client?: string | null
  errors?: string[]
}
const notes = new WeakMap<HttpContext, McpNote>()

function note(ctx: HttpContext, value: McpNote) {
  notes.set(ctx, { ...notes.get(ctx), ...value })
}

async function logMcp(ctx: HttpContext, next: NextFn) {
  const started = performance.now()
  try {
    await next()
  } finally {
    const { request, response } = ctx
    const raw = response.response
    const n = notes.get(ctx) ?? {}
    ctx.logger.info(
      {
        http: request.method(),
        status: raw.headersSent ? raw.statusCode : response.getStatus(),
        ms: Math.round(performance.now() - started),
        rpc: describeRpc(request.body()),
        client: n.client ?? ctx.actor?.clientId ?? undefined,
        via: ctx.actor?.via,
        refused: n.refused,
        errors: n.errors?.length ? n.errors : undefined,
        protocol: request.header('mcp-protocol-version'),
        accept: request.header('accept'),
        ua: request.header('user-agent'),
      },
      'MCP request'
    )
  }
}

/** "initialize", "tools/call search_entries", one per message of a batch */
function describeRpc(body: unknown): string[] {
  const messages = Array.isArray(body) ? body : [body]
  return messages.map((m) => {
    if (!m || typeof m !== 'object') return '?'
    const { method, params } = m as { method?: unknown; params?: { name?: unknown } }
    const name = method === 'tools/call' && typeof params?.name === 'string' ? ` ${params.name}` : ''
    return `${typeof method === 'string' ? method : '?'}${name}`
  })
}

/** Protocol errors and tool errors in a JSON-RPC response body, shortened */
function rpcErrors(body: string): string[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return []
  }
  const short = (text: string) => (text.length > 300 ? `${text.slice(0, 300)}…` : text)
  return (Array.isArray(parsed) ? parsed : [parsed]).flatMap((m: any) => {
    if (m?.error) return [short(`${m.error.code}: ${m.error.message}`)]
    if (m?.result?.isError) {
      const text = m.result.content?.find((c: any) => c?.type === 'text')?.text
      return [short(`tool: ${typeof text === 'string' ? text : 'error'}`)]
    }
    return []
  })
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
  captureErrors(ctx, res)
  const closed = new Promise<void>((resolve) => res.once('close', () => resolve()))
  try {
    await server.connect(transport)
    await transport.handleRequest(request.request, res, withoutRefusedNulls(server, request.body()))
    if (!res.writableEnded) await closed
  } finally {
    await transport.close()
    await server.close()
  }
}

/** Keep a copy of the response body (JSON, small) to log its errors */
function captureErrors(ctx: HttpContext, res: HttpContext['response']['response']) {
  const chunks: Buffer[] = []
  const keep = (chunk: unknown, encoding?: unknown) => {
    if (chunk === undefined || chunk === null || typeof chunk === 'function') return
    chunks.push(
      chunk instanceof Uint8Array // Buffers too; the SDK writes Uint8Arrays
        ? Buffer.from(chunk)
        : Buffer.from(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8')
    )
  }
  const write = res.write.bind(res)
  const end = res.end.bind(res)
  res.write = ((chunk: any, ...rest: any[]) => {
    keep(chunk, rest[0])
    return write(chunk, ...rest)
  }) as typeof res.write
  res.end = ((chunk?: any, ...rest: any[]) => {
    keep(chunk, rest[0])
    note(ctx, { errors: rpcErrors(Buffer.concat(chunks).toString('utf8')) })
    return end(chunk, ...rest)
  }) as typeof res.end
}

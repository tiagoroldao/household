import Provider, { errors, type Configuration, type KoaContextWithOIDC } from 'oidc-provider'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import SqliteAdapter, { pruneExpired } from '#oidc/adapter'
import { signingKeys } from '#services/keys'
import { accountClaims } from '#services/people'
import { appForResource, isHubResource } from '#services/apps'
import { learningClient } from '#services/clients'
import { canonicalResources } from '#oidc/resources'

/**
 * The household's OAuth 2.1 / OpenID Connect provider
 * (docs/standards/household-app.md, section 5; docs/adr). Its endpoints
 * live under /oidc, its discovery documents at the root; app/oidc/mount.ts
 * routes requests to it before Adonis sees them.
 */

export const OIDC_ROUTES = {
  authorization: '/oidc/auth',
  end_session: '/oidc/session/end',
  introspection: '/oidc/token/introspection',
  jwks: '/oidc/jwks',
  pushed_authorization_request: '/oidc/request',
  registration: '/oidc/reg',
  revocation: '/oidc/token/revocation',
  token: '/oidc/token',
  userinfo: '/oidc/me',
  code_verification: '/oidc/device',
  device_authorization: '/oidc/device/auth',
  backchannel_authentication: '/oidc/backchannel',
  challenge: '/oidc/challenge',
  credential: '/oidc/credential',
} as const

/** The hub's Adonis session cookie (config/session.ts) */
const SESSION_COOKIE = 'hub-session'
const HOUR = 60 * 60
const DAY = 24 * HOUR

async function configuration(): Promise<Configuration> {
  const appKey = env.get('APP_KEY').release()
  return {
    adapter: SqliteAdapter,
    jwks: (await signingKeys()) as Configuration['jwks'],
    routes: OIDC_ROUTES,
    cookies: {
      keys: [appKey],
      long: { secure: app.inProduction, sameSite: 'lax' },
      short: { secure: app.inProduction, sameSite: 'lax' },
    },
    claims: {
      openid: ['sub'],
      profile: ['name', 'person'],
      email: ['email'],
    },
    scopes: ['openid', 'offline_access', 'profile', 'email'],
    // Apps read who signed in from the ID token, without calling userinfo
    conformIdTokenClaims: false,
    async findAccount(_ctx, sub) {
      const claims = await accountClaims(sub)
      if (!claims) return undefined
      return { accountId: claims.sub, claims: async () => claims }
    },
    interactions: {
      url: (_ctx, interaction) => `/interaction/${interaction.uid}`,
    },
    pkce: { required: () => true },
    features: {
      devInteractions: { enabled: false },
      // Private use: clients don't register themselves; an admin registers
      // them in the hub (Clients), and a member still consents
      registration: { enabled: false },
      revocation: { enabled: true },
      rpInitiatedLogout: {
        enabled: true,
        // Signing out of an app signs out of the hub too (its own session)
        async logoutSource(ctx, form) {
          ctx.body = page(
            'Sign out',
            `<p>Sign out of the household on this device?</p>${form}
             <button autofocus type="submit" form="op.logoutForm" value="yes" name="logout">Sign out</button>`
          )
        },
        async postLogoutSuccessSource(ctx) {
          ctx.body = page(
            'Signed out',
            `<p>You're signed out.</p><p><a href="/">Sign in again</a></p>`
          )
        },
      },
      resourceIndicators: {
        enabled: true,
        // A client asking for an app's scopes without naming it: the one app they name
        async defaultResource(_ctx, _client, oneOf) {
          return oneOf
        },
        useGrantedResource: async () => true,
        async getResourceServerInfo(_ctx, resource) {
          if (isHubResource(resource)) {
            return {
              scope: 'hub:read',
              audience: env.get('APP_URL'),
              accessTokenFormat: 'jwt',
              accessTokenTTL: HOUR,
              jwt: { sign: { alg: 'ES256' } },
            }
          }
          const target = await appForResource(resource)
          if (!target) throw new errors.InvalidTarget(`No household app at ${resource}`)
          return {
            scope: `${target.id}:read ${target.id}:write`,
            // One audience per app, whatever path the client named
            audience: target.url,
            accessTokenFormat: 'jwt',
            accessTokenTTL: HOUR,
            jwt: { sign: { alg: 'ES256' } },
          }
        },
      },
    },
    // Who acts, in every access token (standard, 5.1)
    async extraTokenClaims(_ctx, token) {
      if (!('accountId' in token) || !token.accountId) return undefined
      const claims = await accountClaims(token.accountId)
      return claims ? { person: claims.person, name: claims.name } : undefined
    },
    // Clients that may refresh get refresh tokens: MCP clients stay connected
    async issueRefreshToken(_ctx, client) {
      return client.grantTypeAllowed('refresh_token')
    },
    ttl: {
      AccessToken: HOUR,
      AuthorizationCode: 60,
      IdToken: HOUR,
      Interaction: HOUR,
      Session: 30 * DAY,
      Grant: 365 * DAY,
      RefreshToken: 60 * DAY,
      ClientCredentials: 10 * 60,
    },
    extraClientMetadata: { properties: ['urn:household:app'] },
    async renderError(ctx, out) {
      ctx.type = 'html'
      ctx.body = page(
        'Something went wrong',
        `<p>${escape(String(out.error_description ?? out.error))}</p><p><a href="/">Back to the household</a></p>`
      )
    },
  }
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  )

/** The provider's own few pages, plain and in the household's colours */
function page(title: string, body: string) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><style>
body{font-family:ui-sans-serif,system-ui,sans-serif;background:oklch(0.975 0.008 95);color:oklch(0.22 0.01 150);display:grid;place-content:center;min-height:100vh;margin:0}
main{background:#fff;border:1px solid oklch(0.9 0.008 95);border-radius:.75rem;padding:1.5rem 2rem;max-width:22rem}
h1{font-size:1.25rem;margin:0 0 .75rem}button{background:oklch(0.47 0.1 155);color:#fff;border:0;border-radius:.5rem;padding:.6rem 1rem;font:inherit;cursor:pointer}a{color:oklch(0.47 0.1 155)}
</style></head><body><main><h1>${escape(title)}</h1>${body}</main></body></html>`
}

let instance: Promise<Provider> | undefined

export function oidcProvider() {
  instance ??= (async () => {
    await pruneExpired()
    const provider = new Provider(env.get('APP_URL'), await configuration())
    // Behind a TLS-terminating proxy: Caddy in compose.yaml, or a Cloudflare
    // tunnel in development (npm run tunnel)
    provider.proxy = app.inProduction || env.get('APP_URL').startsWith('https:')
    // A client without redirect URIs yet: its first sign-in asks an admin to
    // allow the one it uses, instead of failing (ClientsController.redirect)
    provider.use(async (ctx, next) => {
      const clientId = ctx.query.client_id
      if (
        ctx.path === OIDC_ROUTES.authorization &&
        ctx.method === 'GET' &&
        typeof clientId === 'string' &&
        typeof ctx.query.redirect_uri === 'string' &&
        (await learningClient(clientId))
      ) {
        return ctx.redirect(`/clients/${encodeURIComponent(clientId)}/redirect?${ctx.querystring}`)
      }
      return next()
    })
    // An app is one resource, by its origin or its MCP endpoint (#oidc/resources)
    provider.use(async (ctx, next) => {
      await canonicalResources(ctx)
      return next()
    })
    // Signing out (from any app) ends the hub's own session too, or the next
    // sign-in would go through without asking
    provider.use(async (ctx, next) => {
      await next()
      if (ctx.path === `${OIDC_ROUTES.end_session}/confirm` && ctx.method === 'POST') {
        ctx.cookies.set(SESSION_COOKIE, null, { path: '/' })
      }
    })
    logRefusals(provider)
    return provider
  })().catch((error) => {
    instance = undefined
    throw error
  })
  return instance
}

export type OidcContext = KoaContextWithOIDC

/**
 * Refused OAuth requests, in the log: the member only sees an error page,
 * and setting up a client (Clients) needs to know what it asked for
 */
function logRefusals(provider: Provider) {
  const describe = (ctx: KoaContextWithOIDC, error: Error & { error_description?: string }) => {
    const params = (ctx.oidc?.params ?? ctx.query ?? {}) as Record<string, unknown>
    return {
      path: ctx.path,
      clientId: params.client_id,
      redirectUri: params.redirect_uri,
      resource: params.resource,
      scope: params.scope,
      error: error.message,
      description: error.error_description,
    }
  }
  provider.on('authorization.error', (ctx, error) =>
    logger.warn(describe(ctx, error), 'OAuth authorization refused')
  )
  provider.on('grant.error', (ctx, error) =>
    logger.warn(describe(ctx, error), 'OAuth token request refused')
  )
  provider.on('server_error', (ctx, error) =>
    logger.error({ ...describe(ctx, error), stack: error.stack }, 'OAuth server error')
  )
}

import type { HttpContext } from '@adonisjs/core/http'
import * as oidc from 'openid-client'
import { householdConfig } from '../config.js'
import { forgetSetupCheck, householdSetupStatus, type SetupStatus } from '../setup.js'
import { forgetSessionMember, putSessionMember } from './context.js'

/**
 * Signing members in to the app's pages with OpenID Connect against the hub
 * (standard, section 5.3): code flow with PKCE, the member kept in the
 * app's session.
 */

let discovered: Promise<oidc.Configuration> | undefined

function oidcConfig() {
  const config = householdConfig()
  if (!config.clientSecret) throw new Error('HUB_CLIENT_SECRET is not set')
  discovered ??= oidc
    // The hub registers apps for HTTP Basic (standard, 5.3)
    .discovery(
      new URL(config.hubUrl),
      config.appId,
      undefined,
      oidc.ClientSecretBasic(config.clientSecret),
      {
        execute: config.hubUrl.startsWith('http://') ? [oidc.allowInsecureRequests] : [],
      }
    )
    .catch((error) => {
      discovered = undefined
      throw error
    })
  return discovered
}

const PENDING_KEY = 'household_login'

/**
 * What to do when the app isn't set up in the hub: the app's
 * `errors/setup_needed` page (props: `setup`), or plain text without Inertia
 */
export function renderSetupNeeded(ctx: HttpContext, setup: SetupStatus) {
  ctx.response.status(503)
  const inertia = (
    ctx as unknown as {
      inertia?: { render(page: string, props: object): unknown }
    }
  ).inertia
  if (inertia) return inertia.render('errors/setup_needed', { setup })
  return ctx.response.send(
    `This app isn't set up in the household hub yet (${setup.problem.kind}). See ${setup.hubUrl}`
  )
}

/** Only paths on this app, so a login can't be bounced elsewhere */
function safeNext(next: unknown) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

export async function login(ctx: HttpContext) {
  const config = householdConfig()
  const setup = await householdSetupStatus()
  if (setup) return renderSetupNeeded(ctx, setup)
  const verifier = oidc.randomPKCECodeVerifier()
  const state = oidc.randomState()
  ctx.session.put(PENDING_KEY, {
    verifier,
    state,
    next: safeNext(ctx.request.input('next')),
  })
  const url = oidc.buildAuthorizationUrl(await oidcConfig(), {
    redirect_uri: `${config.appUrl}/auth/callback`,
    scope: 'openid profile',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
    state,
  })
  return ctx.response.redirect().withQs(false).toPath(url.href)
}

export async function callback(ctx: HttpContext) {
  const config = householdConfig()
  const pending = ctx.session.pull(PENDING_KEY) as
    { verifier: string; state: string; next: string } | undefined
  if (!pending) return ctx.response.redirect().withQs(false).toPath('/auth/login')
  const current = new URL(ctx.request.url(true), config.appUrl)
  let tokens: Awaited<ReturnType<typeof oidc.authorizationCodeGrant>>
  try {
    tokens = await oidc.authorizationCodeGrant(await oidcConfig(), current, {
      pkceCodeVerifier: pending.verifier,
      expectedState: pending.state,
    })
  } catch (error) {
    // The hub may have stopped taking the app (removed, secret rotated)
    forgetSetupCheck()
    const setup = await householdSetupStatus({ fresh: true })
    if (setup) return renderSetupNeeded(ctx, setup)
    throw error
  }
  const claims = tokens.claims()
  if (!claims) throw new Error('The hub sent no ID token')
  ctx.session.regenerate()
  putSessionMember(
    ctx,
    {
      sub: claims.sub,
      personId: typeof claims.person === 'string' ? claims.person : null,
      name: typeof claims.name === 'string' ? claims.name : null,
    },
    tokens.id_token
  )
  return ctx.response.redirect().withQs(false).toPath(pending.next)
}

export async function logout(ctx: HttpContext) {
  const config = householdConfig()
  const idToken = forgetSessionMember(ctx)
  if (!config.clientSecret) return ctx.response.redirect().withQs(false).toPath('/')
  const url = oidc.buildEndSessionUrl(await oidcConfig(), {
    post_logout_redirect_uri: config.appUrl,
    ...(idToken ? { id_token_hint: idToken } : {}),
  })
  return ctx.response.redirect().withQs(false).toPath(url.href)
}

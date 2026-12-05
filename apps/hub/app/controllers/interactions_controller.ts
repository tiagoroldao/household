import type { HttpContext } from '@adonisjs/core/http'
import type Provider from 'oidc-provider'
import Account from '#models/account'
import App from '#models/app'
import { oidcProvider } from '#oidc/provider'
import { appForResource, isHubResource } from '#services/apps'
import { consentValidator, loginValidator } from '#validators/account'
import type { ConsentResourceView } from '#shared/views'

/**
 * The member's part of an OpenID Connect / OAuth flow: signing in (once
 * per device: the hub's session signs them in everywhere) and consenting
 * to a client (an MCP client asking for an app). The household's own apps
 * skip consent.
 */

type Details = Awaited<ReturnType<Provider['interactionDetails']>>

/** Inertia visits follow redirects with XHR: leave the page instead */
function leave({ request, response, inertia }: HttpContext, url: string) {
  if (request.header('x-inertia')) return inertia.location(url)
  return response.redirect(url)
}

async function finish(ctx: HttpContext, provider: Provider, result: Record<string, unknown>) {
  const url = await provider.interactionResult(ctx.request.request, ctx.response.response, result, {
    mergeWithLastSubmission: true,
  })
  return leave(ctx, url)
}

async function resourcesAsked(details: Details): Promise<ConsentResourceView[]> {
  const missing = (details.prompt.details.missingResourceScopes ?? {}) as Record<string, string[]>
  const views: ConsentResourceView[] = []
  for (const [resource, scopes] of Object.entries(missing)) {
    if (isHubResource(resource)) {
      views.push({
        resource,
        appId: 'hub',
        appName: 'Household',
        description: "The household's apps and people, and following links between apps",
        sensitivity: 'normal',
        canWrite: false,
        suggested: 'read',
      })
      continue
    }
    const app = await appForResource(resource)
    if (!app) continue
    const manifest = app.parsedManifest
    const canWrite = scopes.includes(`${app.id}:write`)
    const isPrivate = manifest.auth.sensitivity === 'private'
    views.push({
      resource,
      appId: app.id,
      appName: app.name,
      description: manifest.description,
      sensitivity: manifest.auth.sensitivity,
      canWrite,
      suggested: isPrivate ? 'none' : canWrite ? 'write' : 'read',
    })
  }
  return views
}

/** Grant what was asked, cut down to what the member chose per app */
async function grantConsent(
  provider: Provider,
  details: Details,
  accountId: string,
  choices: Record<string, 'none' | 'read' | 'write'> | 'all'
) {
  const clientId = String(details.params.client_id)
  const grant = details.grantId
    ? ((await provider.Grant.find(details.grantId)) ?? new provider.Grant({ accountId, clientId }))
    : new provider.Grant({ accountId, clientId })
  const prompt = details.prompt.details
  if (prompt.missingOIDCScope) grant.addOIDCScope((prompt.missingOIDCScope as string[]).join(' '))
  if (prompt.missingOIDCClaims) grant.addOIDCClaims(prompt.missingOIDCClaims as string[])
  const missing = (prompt.missingResourceScopes ?? {}) as Record<string, string[]>
  for (const [resource, scopes] of Object.entries(missing)) {
    const choice = choices === 'all' ? 'write' : (choices[resource] ?? 'none')
    const allowed = scopes.filter(
      (s) => choice === 'write' || (choice === 'read' && s.endsWith(':read'))
    )
    const refused = scopes.filter((s) => !allowed.includes(s))
    if (allowed.length) grant.addResourceScope(resource, allowed.join(' '))
    // Refused, not just missing: the client gets less, rather than asking again
    if (refused.length) grant.rejectResourceScope(resource, refused.join(' '))
  }
  return grant.save()
}

export default class InteractionsController {
  async show(ctx: HttpContext) {
    const provider = await oidcProvider()
    const details = await provider.interactionDetails(ctx.request.request, ctx.response.response)
    const client = await provider.Client.find(String(details.params.client_id))
    if (!client) return ctx.response.badRequest('Unknown client')

    if (details.prompt.name === 'login') {
      // Already signed in to the hub: that's the member
      if (await ctx.auth.use('web').check()) {
        return finish(ctx, provider, { login: { accountId: String(ctx.auth.user!.id) } })
      }
      return ctx.inertia.render('auth/login', {
        interaction: { uid: details.uid, clientName: client.clientName ?? client.clientId },
        firstBoot: false,
      })
    }

    const accountId = String(details.session?.accountId ?? '')
    if (await App.find(client.clientId)) {
      // The household's own app: no consent screen
      const grantId = await grantConsent(provider, details, accountId, 'all')
      return finish(ctx, provider, { consent: { grantId } })
    }
    return ctx.inertia.render('auth/consent', {
      uid: details.uid,
      clientName: client.clientName ?? client.clientId,
      clientUri: (client.clientUri as string | undefined) ?? null,
      resources: await resourcesAsked(details),
      staysConnected: client.grantTypeAllowed('refresh_token'),
    })
  }

  async login(ctx: HttpContext) {
    const provider = await oidcProvider()
    const details = await provider.interactionDetails(ctx.request.request, ctx.response.response)
    if (details.prompt.name !== 'login') return ctx.response.badRequest('Not signing in')
    const { email, password } = await ctx.request.validateUsing(loginValidator)
    const account = await Account.verifyCredentials(email, password)
    await ctx.auth.use('web').login(account)
    return finish(ctx, provider, { login: { accountId: String(account.id) } })
  }

  async consent(ctx: HttpContext) {
    const provider = await oidcProvider()
    const details = await provider.interactionDetails(ctx.request.request, ctx.response.response)
    if (details.prompt.name !== 'consent') return ctx.response.badRequest('Not consenting')
    const { access } = await ctx.request.validateUsing(consentValidator)
    const grantId = await grantConsent(
      provider,
      details,
      String(details.session!.accountId),
      access ?? {}
    )
    return finish(ctx, provider, { consent: { grantId } })
  }

  async abort(ctx: HttpContext) {
    const provider = await oidcProvider()
    return finish(ctx, provider, {
      error: 'access_denied',
      error_description: 'The member said no',
    })
  }
}

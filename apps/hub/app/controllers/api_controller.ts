import type { HttpContext } from '@adonisjs/core/http'
import { STANDARD_VERSION, verifyAccessToken, type Actor } from '@household/kit'
import App from '#models/app'
import { appFromBasicAuth } from '#services/apps'
import { peopleEntries } from '#services/people'
import { introspectFor } from '#services/tokens'
import { LinkError, openUrl, resolveLink } from '#services/links'
import env from '#start/env'

/**
 * The hub's API for apps and programs (docs/standards/household-app.md):
 * discovery, people, token introspection, links.
 */
export default class ApiController {
  async discovery({ response }: HttpContext) {
    const hubUrl = env.get('APP_URL')
    const apps = await App.query().orderBy('name')
    return response.json({
      standard: STANDARD_VERSION,
      name: env.get('HOUSEHOLD_NAME') ?? 'Household',
      hub: { url: hubUrl, issuer: hubUrl, mcp: { url: `${hubUrl}/mcp` } },
      apps: apps.map((a) => ({ id: a.id, name: a.name, url: a.url, manifest: a.parsedManifest })),
    })
  }

  /** RFC 7662, for personal tokens; the app authenticates with its id and secret */
  async introspect({ request, response }: HttpContext) {
    const app = await appFromBasicAuth(request.header('authorization'))
    if (!app) return response.unauthorized({ error: 'invalid_client' })
    return response.json(await introspectFor(app, String(request.input('token') ?? '')))
  }

  async people({ request, response }: HttpContext) {
    const app = await appFromBasicAuth(request.header('authorization'))
    if (!app) return response.unauthorized({ error: 'invalid_client' })
    return response.json(await peopleEntries())
  }

  /** A link's summary, for a signed-in member or a client with a hub token */
  async links(ctx: HttpContext) {
    const actor = await apiActor(ctx)
    if (!actor) return ctx.response.unauthorized({ error: 'Sign in, or send a hub token' })
    try {
      return ctx.response.json(await resolveLink(String(ctx.request.input('uri') ?? ''), actor))
    } catch (error) {
      if (error instanceof LinkError)
        return ctx.response.status(error.status).json({ error: error.message })
      throw error
    }
  }

  async open({ request, response }: HttpContext) {
    try {
      return response.redirect(await openUrl(String(request.input('uri') ?? '')))
    } catch (error) {
      if (error instanceof LinkError) return response.status(error.status).send(error.message)
      throw error
    }
  }
}

async function apiActor({ auth, request }: HttpContext): Promise<Actor | null> {
  const header = request.header('authorization') ?? ''
  if (header.startsWith('Bearer ')) {
    const actor = await verifyAccessToken(header.slice(7).trim())
    return actor?.scopes.includes('hub:read') ? actor : null
  }
  if (!(await auth.use('web').check())) return null
  const account = auth.user!
  await account.load('person')
  return {
    sub: String(account.id),
    personId: account.person.id,
    name: account.person.name,
    scopes: ['hub:read'],
    clientId: null,
    via: 'session',
  }
}

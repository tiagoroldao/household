import type { HttpContext } from '@adonisjs/core/http'
import {
  acceptableRedirect,
  allowRedirect,
  ClientError,
  KNOWN_REDIRECTS,
  learningClient,
  listClients,
  registerClient,
  removeClient,
  updateClient,
} from '#services/clients'
import { OIDC_ROUTES } from '#oidc/provider'
import { allowRedirectValidator, clientUpdateValidator, clientValidator } from '#validators/account'
import env from '#start/env'

const lines = (text: string | undefined) => (text ?? '').split(/\s+/).filter(Boolean)

/** MCP clients, registered by admins: clients don't register themselves */
export default class ClientsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('clients/index', {
      clients: await listClients(),
      known: KNOWN_REDIRECTS,
      hubUrl: env.get('APP_URL'),
    })
  }

  async store({ request, response, session, auth }: HttpContext) {
    const input = await request.validateUsing(clientValidator)
    const redirectUris = lines(input.redirectUris)
    const bad = redirectUris.find((uri) => !acceptableRedirect(uri))
    if (bad) {
      session.flash('error', `"${bad}" can't be a redirect URI`)
      return response.redirect().back()
    }
    const { client, secret } = await registerClient(auth.user!, { ...input, redirectUris })
    session.flash('secret', {
      label: `${client.name}: client ID ${client.id}${secret ? ', and this client secret' : ' (public client: no secret)'}`,
      value: secret ?? client.id,
    })
    return response.redirect().back()
  }

  async update({ params, request, response, session }: HttpContext) {
    const input = await request.validateUsing(clientUpdateValidator)
    const redirectUris = lines(input.redirectUris)
    const bad = redirectUris.find((uri) => !acceptableRedirect(uri))
    if (bad) {
      session.flash('error', `"${bad}" can't be a redirect URI`)
      return response.redirect().back()
    }
    await updateClient(params.id, { name: input.name, redirectUris })
    session.flash('success', 'Client saved')
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await removeClient(params.id)
    session.flash('success', 'Client removed, and disconnected everywhere')
    return response.redirect().back()
  }

  /**
   * A client's first sign-in, while it has no redirect URI: an admin allows
   * the one it asked for, and the sign-in carries on (app/oidc/provider.ts)
   */
  async redirect({ params, request, inertia, auth }: HttpContext) {
    const client = await learningClient(params.id)
    const query = request.parsedUrl.query ?? ''
    const uri = String(new URLSearchParams(query).get('redirect_uri') ?? '')
    return inertia.render('clients/allow_redirect', {
      client: client ? { id: client.id, name: client.name } : null,
      uri,
      acceptable: acceptableRedirect(uri),
      query,
      canAllow: !!auth.user?.isAdmin,
    })
  }

  async allowRedirect({ params, request, response, session }: HttpContext) {
    const { uri, query } = await request.validateUsing(allowRedirectValidator)
    const resumed = new URLSearchParams(query)
    if (resumed.get('client_id') !== params.id || resumed.get('redirect_uri') !== uri) {
      session.flash('error', "That sign-in doesn't match this client")
      return response.redirect().toRoute('clients.index')
    }
    try {
      await allowRedirect(params.id, uri)
    } catch (error) {
      if (!(error instanceof ClientError)) throw error
      session.flash('error', error.message)
      return response.redirect().toRoute('clients.index')
    }
    // The authorization endpoint is fixed: only the query comes from the request
    return response.redirect().withQs(false).toPath(`${OIDC_ROUTES.authorization}?${resumed}`)
  }
}

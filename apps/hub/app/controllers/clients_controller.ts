import type { HttpContext } from '@adonisjs/core/http'
import { KNOWN_REDIRECTS, listClients, registerClient, removeClient } from '#services/clients'
import { clientValidator } from '#validators/account'
import env from '#start/env'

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
    const redirectUris = input.redirectUris.split(/\s+/).filter(Boolean)
    for (const uri of redirectUris) {
      if (!URL.canParse(uri)) {
        session.flash('error', `"${uri}" isn't a URL`)
        return response.redirect().back()
      }
    }
    const { client, secret } = await registerClient(auth.user!, { ...input, redirectUris })
    session.flash('secret', {
      label: `${client.name}: client ID ${client.id}${secret ? ', and this client secret' : ' (public client: no secret)'}`,
      value: secret ?? client.id,
    })
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await removeClient(params.id)
    session.flash('success', 'Client removed, and disconnected everywhere')
    return response.redirect().back()
  }
}

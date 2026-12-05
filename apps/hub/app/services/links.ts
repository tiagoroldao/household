import { parseLink, type Actor, type LinkSummary } from '@household/kit'
import App from '#models/app'
import Person from '#models/person'
import { personEntry } from '#services/people'
import { clientMayRead } from '#services/grants'
import { mintAccessToken } from '#services/keys'
import env from '#start/env'

/**
 * Following links (standard, section 4): opening one sends a person to the
 * record's page; resolving one reads its summary from its app, on a
 * member's behalf and only where their client could read anyway.
 */

export class LinkError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 502
  ) {
    super(message)
  }
}

async function target(uri: string) {
  const link = parseLink(uri)
  if (!link) throw new LinkError(`"${uri}" isn't a household link (hh://<app>/<type>/<id>)`, 400)
  if (link.app === 'hub') return { link, app: null }
  const app = await App.find(link.app)
  if (!app) throw new LinkError(`No app "${link.app}" in this household`, 404)
  return { link, app }
}

/** The page a link opens */
export async function openUrl(uri: string) {
  const { link, app } = await target(uri)
  if (!app) return `${env.get('APP_URL')}/people`
  const type = app.parsedManifest.links.types.find((t) => t.type === link.type)
  if (!type) throw new LinkError(`${app.name} has no "${link.type}" records`, 404)
  return type.web.replace('{id}', encodeURIComponent(link.id))
}

/** May this actor read this app? The hub's pages may; a client only what it was granted */
async function mayRead(actor: Actor, appId: string) {
  if (actor.via === 'session') return true
  if (actor.clientId?.startsWith('pat:')) {
    return actor.scopes.includes(`${appId}:read`) || actor.scopes.includes(`${appId}:write`)
  }
  return actor.clientId ? clientMayRead(actor.sub, actor.clientId, appId) : false
}

export async function resolveLink(uri: string, actor: Actor): Promise<LinkSummary> {
  const { link, app } = await target(uri)
  if (!app) {
    const person = await Person.find(link.id)
    if (link.type !== 'person' || !person) throw new LinkError(`Nothing at ${uri}`, 404)
    const entry = personEntry(person)
    return {
      uri: entry.uri,
      type: 'person',
      title: entry.name,
      people: [entry.id],
      url: `${env.get('APP_URL')}/people`,
    }
  }
  if (!(await mayRead(actor, app.id))) {
    throw new LinkError(
      `This client may not read ${app.name}; connect it to ${app.name} first`,
      403
    )
  }
  const token = await mintAccessToken({
    sub: actor.sub,
    person: actor.personId ?? '',
    name: actor.name ?? '',
    audience: app.url,
    scope: `${app.id}:read`,
  })
  const summaryUrl = new URL(app.parsedManifest.links.summary)
  summaryUrl.searchParams.set('uri', uri)
  let response: Response
  try {
    response = await fetch(summaryUrl, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    })
  } catch {
    throw new LinkError(`${app.name} didn't answer`, 502)
  }
  if (response.status === 404) throw new LinkError(`Nothing at ${uri}`, 404)
  if (!response.ok) throw new LinkError(`${app.name} answered ${response.status}`, 502)
  return (await response.json()) as LinkSummary
}

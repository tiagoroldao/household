import { randomBytes, timingSafeEqual } from 'node:crypto'
import encryption from '@adonisjs/core/services/encryption'
import { STANDARD_VERSION, type AppManifest } from '@household/kit'
import App from '#models/app'
import env from '#start/env'
import type { AppView } from '#shared/views'

/**
 * The app registry: an admin adds an app from its base URL, the hub reads
 * its manifest and gives it a client secret (shown once).
 */

const APP_ID = /^[a-z][a-z0-9-]*$/
const RESERVED = new Set(['hub'])

const trim = (url: string) => url.trim().replace(/\/+$/, '')

export async function fetchManifest(baseUrl: string): Promise<AppManifest> {
  const url = `${trim(baseUrl)}/.well-known/household-app.json`
  let response: Response
  try {
    response = await fetch(url, { headers: { Accept: 'application/json' } })
  } catch {
    throw new Error(`Couldn't reach ${url}`)
  }
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  const manifest = (await response.json()) as AppManifest
  if (manifest.standard !== STANDARD_VERSION) {
    throw new Error(
      `The app follows standard ${manifest.standard}; the hub knows ${STANDARD_VERSION}`
    )
  }
  if (!APP_ID.test(manifest.id ?? '') || RESERVED.has(manifest.id)) {
    throw new Error(`"${manifest.id}" isn't a valid app id`)
  }
  if (trim(manifest.url) !== trim(baseUrl)) {
    throw new Error(`The manifest says the app lives at ${manifest.url}, not ${trim(baseUrl)}`)
  }
  return manifest
}

/** Register an app; returns its secret, which is never shown again */
export async function registerApp(baseUrl: string, manifest?: AppManifest) {
  manifest ??= await fetchManifest(baseUrl)
  if (await App.find(manifest.id))
    throw new Error(`An app with id "${manifest.id}" is already registered`)
  const secret = randomBytes(32).toString('base64url')
  const app = await App.create({
    id: manifest.id,
    name: manifest.name,
    url: trim(manifest.url),
    manifest: JSON.stringify(manifest),
    clientSecret: encryption.encrypt(secret),
  })
  return { app, secret }
}

export async function refreshManifest(app: App) {
  const manifest = await fetchManifest(app.url)
  if (manifest.id !== app.id) throw new Error(`The app now calls itself "${manifest.id}"`)
  app.merge({ name: manifest.name, manifest: JSON.stringify(manifest) })
  await app.save()
  return app
}

/** A new secret, for when the old one leaked; the app needs it in its environment */
export async function rotateSecret(app: App) {
  const secret = randomBytes(32).toString('base64url')
  app.clientSecret = encryption.encrypt(secret)
  await app.save()
  return secret
}

export function appSecret(app: App): string {
  return encryption.decrypt<string>(app.clientSecret) ?? ''
}

/** The app an `Authorization: Basic` header authenticates, if any */
export async function appFromBasicAuth(header: string | undefined): Promise<App | null> {
  if (!header?.startsWith('Basic ')) return null
  const [id, secret] = Buffer.from(header.slice(6), 'base64').toString().split(':')
  const app = id ? await App.find(decodeURIComponent(id)) : null
  if (!app || !secret) return null
  const expected = Buffer.from(appSecret(app))
  const given = Buffer.from(decodeURIComponent(secret))
  return expected.length === given.length && timingSafeEqual(expected, given) ? app : null
}

/** The app a resource indicator names: its base URL, or anything under it (`…/mcp`) */
export async function appForResource(resource: string): Promise<App | null> {
  const apps = await App.all()
  const target = trim(resource)
  return apps.find((a) => target === a.url || target.startsWith(`${a.url}/`)) ?? null
}

export function isHubResource(resource: string) {
  const hub = trim(env.get('APP_URL'))
  const target = trim(resource)
  return target === hub || target.startsWith(`${hub}/`)
}

export function appView(app: App): AppView {
  const manifest = app.parsedManifest
  return {
    id: app.id,
    name: app.name,
    description: manifest.description,
    url: app.url,
    version: manifest.version,
    sensitivity: manifest.auth.sensitivity,
    scopes: manifest.auth.scopes,
    linkTypes: manifest.links.types.map((t) => t.name),
    mcpUrl: manifest.mcp.url,
  }
}

export async function listApps() {
  const apps = await App.query().orderBy('name')
  return apps.map(appView)
}

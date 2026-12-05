/**
 * Where this app and its hub are, from the environment (each app declares
 * these in its start/env.ts):
 *
 * - HOUSEHOLD_APP_ID: the app's id (`basket`), its OAuth client id
 * - APP_URL: the app's public base URL, also its OAuth resource
 * - HUB_URL: the hub's public URL, also the token issuer
 * - HUB_CLIENT_SECRET: the secret the hub showed when the app was registered
 *   (needed to sign members in, and to ask the hub about people and tokens)
 */
export type HouseholdConfig = {
  appId: string
  appUrl: string
  hubUrl: string
  clientSecret: string | undefined
}

const trim = (url: string) => url.replace(/\/+$/, '')

export function householdConfig(): HouseholdConfig {
  const env = process.env
  const missing = ['HOUSEHOLD_APP_ID', 'APP_URL', 'HUB_URL'].filter(
    (name) => !env[name]
  )
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`)
  return {
    appId: env.HOUSEHOLD_APP_ID!,
    appUrl: trim(env.APP_URL!),
    hubUrl: trim(env.HUB_URL!),
    clientSecret: env.HUB_CLIENT_SECRET || undefined,
  }
}

/** `Authorization` header authenticating this app to the hub */
export function hubClientAuth(config = householdConfig()) {
  if (!config.clientSecret) throw new Error('HUB_CLIENT_SECRET is not set')
  const credentials = Buffer.from(`${config.appId}:${config.clientSecret}`).toString('base64')
  return `Basic ${credentials}`
}

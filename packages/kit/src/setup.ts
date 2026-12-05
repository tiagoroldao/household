import { householdConfig, hubClientAuth } from './config.js'

/**
 * Whether the app is set up in the hub, so members can sign in: asked before
 * sending a member to the hub, and again when the hub refuses the app. An
 * app that isn't set up shows what to do instead of an error.
 */
export type SetupProblem =
  /** HUB_CLIENT_SECRET is empty: the app was never registered, or its secret not copied */
  | { kind: 'secret-missing' }
  /** The hub doesn't answer at HUB_URL */
  | { kind: 'hub-unreachable'; detail: string }
  /** The hub doesn't know this app's id */
  | { kind: 'not-registered' }
  /** Registered under another URL: the hub would refuse the redirect */
  | { kind: 'url-mismatch'; registeredUrl: string }
  /** The hub refuses HUB_CLIENT_SECRET (rotated in the hub, or mistyped) */
  | { kind: 'wrong-secret' }

export type SetupStatus = {
  problem: SetupProblem
  appId: string
  appUrl: string
  hubUrl: string
}

const TIMEOUT_MS = 5000

/** Once the hub has accepted the app, it stays accepted until it refuses it */
let accepted = false

export function forgetSetupCheck() {
  accepted = false
}

export async function householdSetupStatus(
  options: { fresh?: boolean } = {}
): Promise<SetupStatus | null> {
  if (accepted && !options.fresh) return null
  const config = householdConfig()
  const status = (problem: SetupProblem): SetupStatus => ({
    problem,
    appId: config.appId,
    appUrl: config.appUrl,
    hubUrl: config.hubUrl,
  })

  let household: { apps?: { id: string; url: string }[] }
  try {
    const response = await fetch(`${config.hubUrl}/.well-known/household.json`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok)
      return status({
        kind: 'hub-unreachable',
        detail: `HTTP ${response.status}`,
      })
    household = (await response.json()) as typeof household
  } catch (error) {
    return status({
      kind: 'hub-unreachable',
      detail: (error as Error).message,
    })
  }

  const registered = household.apps?.find((app) => app.id === config.appId)
  if (!registered) return status({ kind: 'not-registered' })
  if (registered.url.replace(/\/+$/, '') !== config.appUrl) {
    return status({ kind: 'url-mismatch', registeredUrl: registered.url })
  }
  if (!config.clientSecret) return status({ kind: 'secret-missing' })

  // Any request authenticated as the app tells whether the hub takes the secret
  try {
    const response = await fetch(`${config.hubUrl}/api/people`, {
      headers: {
        Authorization: hubClientAuth(config),
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (response.status === 401) return status({ kind: 'wrong-secret' })
    if (!response.ok)
      return status({
        kind: 'hub-unreachable',
        detail: `HTTP ${response.status}`,
      })
  } catch (error) {
    return status({
      kind: 'hub-unreachable',
      detail: (error as Error).message,
    })
  }
  accepted = true
  return null
}

import { test } from '@japa/runner'
import { forgetSetupCheck } from '@household/kit'

/**
 * Before sending a member to the hub, the app checks the hub takes it, and
 * shows what to fix instead of an error (@household/kit, setup.ts). The hub
 * is faked by replacing fetch.
 */

const HUB = 'http://hub.test'
const APP = 'http://localhost:3334'

type FakeHub = { apps?: { id: string; url: string }[]; secretOk?: boolean; down?: boolean }

function fakeHubFetch(hub: FakeHub): typeof fetch {
  return async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    if (hub.down) throw new TypeError('fetch failed')
    if (url === `${HUB}/.well-known/household.json`) {
      return Response.json({ standard: 1, apps: hub.apps ?? [] })
    }
    if (url === `${HUB}/api/people`) {
      return hub.secretOk ? Response.json([]) : new Response('Unauthorized', { status: 401 })
    }
    if (url === `${HUB}/.well-known/openid-configuration`) {
      return Response.json({
        issuer: HUB,
        authorization_endpoint: `${HUB}/oidc/auth`,
        token_endpoint: `${HUB}/oidc/token`,
        jwks_uri: `${HUB}/oidc/jwks`,
        end_session_endpoint: `${HUB}/oidc/session/end`,
      })
    }
    return new Response('Not found', { status: 404 })
  }
}

test.group('Signing in while the app is not set up in the hub', (group) => {
  const realFetch = globalThis.fetch
  group.each.setup(() => {
    forgetSetupCheck()
    return () => {
      globalThis.fetch = realFetch
      forgetSetupCheck()
    }
  })

  const cases: { name: string; hub: FakeHub; kind: string }[] = [
    { name: "the hub doesn't answer", hub: { down: true }, kind: 'hub-unreachable' },
    { name: "the hub doesn't know the app", hub: { apps: [] }, kind: 'not-registered' },
    {
      name: 'the hub has it at another address',
      hub: { apps: [{ id: 'basket', url: 'https://old.example.com' }] },
      kind: 'url-mismatch',
    },
    {
      name: 'the hub refuses its secret',
      hub: { apps: [{ id: 'basket', url: APP }], secretOk: false },
      kind: 'wrong-secret',
    },
  ]

  for (const { name, hub, kind } of cases) {
    test(`explains what to fix when ${name}`, async ({ client, assert }) => {
      globalThis.fetch = fakeHubFetch(hub)
      const response = await client.get('/auth/login').withInertia()
      response.assertStatus(503)
      response.assertInertiaComponent('errors/setup_needed')
      const setup = response.inertiaProps.setup as { problem: { kind: string }; appUrl: string }
      assert.equal(setup.problem.kind, kind)
      assert.equal(setup.appUrl, APP)
    })
  }

  test('sends the member to the hub once the hub takes the app', async ({ client, assert }) => {
    globalThis.fetch = fakeHubFetch({ apps: [{ id: 'basket', url: APP }], secretOk: true })
    const response = await client.get('/auth/login').redirects(0)
    response.assertStatus(302)
    assert.match(response.header('location') ?? '', /^http:\/\/hub\.test\/oidc\/auth\?/)
  })
})

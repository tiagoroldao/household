import { createHash, randomBytes } from 'node:crypto'
import { test } from '@japa/runner'
import { decodeJwt } from 'jose'
import testUtils from '@adonisjs/core/services/test_utils'
import db from '@adonisjs/lucid/services/db'
import { listConnections } from '#services/grants'
import { type AuthMethod, registerClient, removeClient } from '#services/clients'
import { app, member } from '#tests/helpers/fixtures'
import { BASE, Browser, interactionPath } from '#tests/helpers/browser'

/**
 * OAuth as an MCP client does it (added by an admin): send the member through
 * sign-in and consent, exchange the code. And an app's own sign-in.
 */

const REDIRECT = 'http://localhost:9999/callback'

/** The props of an Inertia page, from its HTML */
function inertiaPage(html: string) {
  const script = /<script[^>]*data-page[^>]*>([\s\S]*?)<\/script>/.exec(html)
  if (script) return JSON.parse(script[1])
  const attribute = /data-page="([^"]+)"/.exec(html)![1]
  return JSON.parse(attribute.replaceAll('&quot;', '"').replaceAll('&amp;', '&'))
}

function pkce() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

/** An MCP client, as an admin adds it in the hub (clients can't register themselves) */
async function addClient(authMethod: AuthMethod = 'client_secret_basic') {
  const { account: admin } = await member({ isAdmin: true })
  const { client, secret } = await registerClient(admin, {
    name: 'Test MCP client',
    redirectUris: [REDIRECT],
    authMethod,
  })
  return { client_id: client.id, secret }
}

function authorizeUrl(clientId: string, challenge: string, resource: string, scope: string) {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: REDIRECT,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    scope,
    resource,
    state: 'xyz',
  })
  return `/oidc/auth?${params}`
}

type TestClient = { client_id: string; secret: string | null }

async function tokenRequest(client: TestClient, body: Record<string, string>) {
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' }
  if (client.secret) {
    headers.Authorization = `Basic ${Buffer.from(`${client.client_id}:${client.secret}`).toString('base64')}`
  }
  const response = await fetch(`${BASE}/oidc/token`, {
    method: 'POST',
    headers,
    body: new URLSearchParams({ ...body, client_id: client.client_id }),
  })
  return { status: response.status, body: (await response.json()) as Record<string, string> }
}

async function exchange(client: TestClient, code: string, verifier: string) {
  const { body } = await tokenRequest(client, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT,
    code_verifier: verifier,
  })
  return body
}

/** Sign in, allow `access`, and exchange the code */
async function connect(
  client: TestClient,
  who: { email: string; password: string },
  resource: string,
  access: string
) {
  const { verifier, challenge } = pkce()
  const browser = new Browser()
  const toLogin = await browser.follow(
    authorizeUrl(
      client.client_id,
      challenge,
      resource,
      `${new URL(resource).hostname.split('.')[0]}:read`
    )
  )
  const afterLogin = await browser.follow(`${interactionPath(toLogin.location)}/login`, {
    method: 'POST',
    form: who,
  })
  const done = await browser.follow(`${interactionPath(afterLogin.location)}/consent`, {
    method: 'POST',
    form: { [`access[${resource}]`]: access },
  })
  return exchange(client, new URL(done.location!).searchParams.get('code')!, verifier)
}

test.group('OpenID Connect', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('publishes discovery documents for OpenID and OAuth clients', async ({ assert }) => {
    for (const path of [
      '/.well-known/openid-configuration',
      '/.well-known/oauth-authorization-server',
    ]) {
      const response = await fetch(`${BASE}${path}`)
      const body = (await response.json()) as Record<string, string>
      assert.equal(body.issuer, BASE)
      assert.equal(body.jwks_uri, `${BASE}/oidc/jwks`)
      assert.notProperty(body, 'registration_endpoint')
    }
  })

  test("clients can't register themselves", async ({ assert }) => {
    const response = await fetch(`${BASE}/oidc/reg`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Stranger', redirect_uris: [REDIRECT] }),
    })
    assert.notEqual(response.status, 201)
    assert.isAbove(response.status, 399)
  })

  test('a public client (no secret) still gets tokens with PKCE', async ({ assert }) => {
    const { account, password } = await member()
    await app('basket')
    const client = await addClient('none')
    assert.isNull(client.secret)
    const tokens = await connect(
      client,
      { email: account.email, password },
      'http://basket.test',
      'read'
    )
    assert.equal(decodeJwt(tokens.access_token).aud, 'http://basket.test')
  })

  test('a confidential client is refused without its secret', async ({ assert }) => {
    const { account, password } = await member()
    await app('basket')
    const client = await addClient()
    const tokens = await connect(
      { ...client, secret: 'wrong' },
      { email: account.email, password },
      'http://basket.test',
      'read'
    )
    assert.equal(tokens.error, 'invalid_client')
  })

  test('a client without a redirect URI asks an admin on its first sign-in', async ({ assert }) => {
    const { account: admin } = await member({ isAdmin: true })
    const { client } = await registerClient(admin, {
      name: 'Gemini',
      redirectUris: [],
      authMethod: 'client_secret_basic',
    })
    const { challenge } = pkce()
    const response = await fetch(
      `${BASE}${authorizeUrl(client.id, challenge, 'http://basket.test', 'basket:read')}`,
      { redirect: 'manual' }
    )
    const location = response.headers.get('location')!
    assert.match(location, new RegExp(`^/clients/${client.id}/redirect\\?`))
    assert.equal(new URL(location, BASE).searchParams.get('redirect_uri'), REDIRECT)
  })

  test('removing a client disconnects it for everyone', async ({ assert }) => {
    const { account, password } = await member()
    await app('basket')
    const client = await addClient()
    const tokens = await connect(
      client,
      { email: account.email, password },
      'http://basket.test',
      'read'
    )
    assert.lengthOf(await listConnections(String(account.id)), 1)

    await removeClient(client.client_id)
    assert.lengthOf(await listConnections(String(account.id)), 0)
    const refresh = await tokenRequest(client, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
    })
    assert.equal(refresh.body.error, 'invalid_client')
  })

  test('an MCP client gets a token for one app, with what the member allowed', async ({
    assert,
  }) => {
    const { account, password, person } = await member({ name: 'Ana' })
    await app('basket')
    const client = await addClient()
    const { verifier, challenge } = pkce()
    const browser = new Browser()

    // Sign in
    const toLogin = await browser.follow(
      authorizeUrl(client.client_id, challenge, 'http://basket.test', 'basket:read basket:write')
    )
    assert.equal(toLogin.response.status, 200)
    const login = interactionPath(toLogin.location)
    const afterLogin = await browser.follow(`${login}/login`, {
      method: 'POST',
      form: { email: account.email, password },
    })

    // Consent: read only
    const consent = interactionPath(afterLogin.location)
    const page = await afterLogin.response.text()
    assert.include(page, 'Test MCP client')
    const done = await browser.follow(`${consent}/consent`, {
      method: 'POST',
      form: { 'access[http://basket.test]': 'read' },
    })
    assert.match(done.location!, /^http:\/\/localhost:9999\/callback\?code=/)
    const code = new URL(done.location!).searchParams.get('code')!

    const tokens = await exchange(client, code, verifier)
    assert.exists(tokens.refresh_token)
    const claims = decodeJwt(tokens.access_token)
    assert.equal(claims.iss, BASE)
    assert.equal(claims.aud, 'http://basket.test')
    assert.equal(claims.scope, 'basket:read')
    assert.equal(claims.sub, String(account.id))
    assert.equal(claims.person, person.id)
    assert.equal(claims.client_id, client.client_id)

    const connections = await listConnections(String(account.id))
    assert.lengthOf(connections, 1)
    assert.deepEqual(connections[0].access, [
      { app: 'basket', appName: 'Basket', scopes: ['basket:read'] },
    ])
  })

  test('an app is one resource, by its origin or its MCP endpoint', async ({ assert }) => {
    // MCP clients connect with the endpoint and refresh with the metadata's origin
    const { account, password } = await member()
    await app('basket')
    const client = await addClient('none')
    const { verifier, challenge } = pkce()
    const browser = new Browser()
    const toLogin = await browser.follow(
      authorizeUrl(client.client_id, challenge, 'http://basket.test/mcp', 'basket:read')
    )
    const afterLogin = await browser.follow(`${interactionPath(toLogin.location)}/login`, {
      method: 'POST',
      form: { email: account.email, password },
    })
    const done = await browser.follow(`${interactionPath(afterLogin.location)}/consent`, {
      method: 'POST',
      form: { 'access[http://basket.test]': 'read' },
    })
    const exchanged = await tokenRequest(client, {
      grant_type: 'authorization_code',
      code: new URL(done.location!).searchParams.get('code')!,
      redirect_uri: REDIRECT,
      code_verifier: verifier,
      resource: 'http://basket.test/mcp',
    })
    assert.equal(exchanged.status, 200)
    assert.equal(decodeJwt(exchanged.body.access_token).aud, 'http://basket.test')

    let refreshToken = exchanged.body.refresh_token
    for (const resource of [
      'http://basket.test',
      'http://basket.test/mcp',
      'http://basket.test/',
    ]) {
      const refreshed = await tokenRequest(client, {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        resource,
      })
      assert.equal(refreshed.status, 200, `${resource}: ${JSON.stringify(refreshed.body)}`)
      assert.equal(decodeJwt(refreshed.body.access_token).aud, 'http://basket.test')
      refreshToken = refreshed.body.refresh_token ?? refreshToken
    }
  })

  test('a refresh token issued for an MCP endpoint refreshes by the origin', async ({ assert }) => {
    const { account, password } = await member()
    await app('basket')
    const client = await addClient()
    const tokens = await connect(
      client,
      { email: account.email, password },
      'http://basket.test',
      'read'
    )
    // As the hub issued them before an app's resources became one
    const row = await db
      .from('oidc_payloads')
      .where({ type: 'RefreshToken', id: tokens.refresh_token })
      .first()
    const payload = { ...JSON.parse(row.payload), resource: 'http://basket.test/mcp' }
    await db
      .from('oidc_payloads')
      .where({ type: 'RefreshToken', id: tokens.refresh_token })
      .update({ payload: JSON.stringify(payload) })

    const refreshed = await tokenRequest(client, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      resource: 'http://basket.test',
    })
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body))
    assert.equal(decodeJwt(refreshed.body.access_token).aud, 'http://basket.test')
  })

  test('a refresh token is still only for its own app', async ({ assert }) => {
    const { account, password } = await member()
    await app('basket')
    await app('chores')
    const client = await addClient()
    const tokens = await connect(
      client,
      { email: account.email, password },
      'http://basket.test',
      'read'
    )
    const refreshed = await tokenRequest(client, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh_token,
      resource: 'http://chores.test/mcp',
    })
    assert.equal(refreshed.body.error, 'invalid_target')
  })

  test("private apps aren't pre-selected", async ({ assert }) => {
    const { account, password } = await member()
    await app('journal', 'private')
    const client = await addClient()
    const { challenge } = pkce()
    const browser = new Browser()
    const toLogin = await browser.follow(
      authorizeUrl(client.client_id, challenge, 'http://journal.test', 'journal:read journal:write')
    )
    const afterLogin = await browser.follow(`${interactionPath(toLogin.location)}/login`, {
      method: 'POST',
      form: { email: account.email, password },
    })
    const page = await afterLogin.response.text()
    const props = inertiaPage(page)
    assert.equal(props.props.resources[0].suggested, 'none')
  })

  test('refuses resources that are not household apps', async ({ assert }) => {
    const client = await addClient()
    const { challenge } = pkce()
    const browser = new Browser()
    const { response, location } = await browser.follow(
      authorizeUrl(client.client_id, challenge, 'http://elsewhere.test', 'x:read')
    )
    assert.include(`${location}${response.status}`, 'invalid_target')
  })

  test("an app's own sign-in skips consent, and signs in once for all apps", async ({ assert }) => {
    const { account, password } = await member()
    const { app: basket, secret } = await app('basket')
    const browser = new Browser()
    const { challenge, verifier } = pkce()
    const params = new URLSearchParams({
      client_id: basket.id,
      response_type: 'code',
      redirect_uri: 'http://basket.test/auth/callback',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      scope: 'openid profile',
      state: 's',
    })
    const toLogin = await browser.follow(`/oidc/auth?${params}`)
    const done = await browser.follow(`${interactionPath(toLogin.location)}/login`, {
      method: 'POST',
      form: { email: account.email, password },
    })
    assert.match(done.location!, /^http:\/\/basket\.test\/auth\/callback\?code=/)

    const response = await fetch(`${BASE}/oidc/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${Buffer.from(`${basket.id}:${secret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: new URL(done.location!).searchParams.get('code')!,
        redirect_uri: 'http://basket.test/auth/callback',
        code_verifier: verifier,
      }),
    })
    const tokens = (await response.json()) as Record<string, string>
    const idToken = decodeJwt(tokens.id_token)
    assert.equal(idToken.sub, String(account.id))
    assert.exists(idToken.person)

    // A second app: the hub session signs the member in without a form
    await app('journal')
    const second = new URLSearchParams({
      ...Object.fromEntries(params),
      client_id: 'journal',
      redirect_uri: 'http://journal.test/auth/callback',
    })
    const again = await browser.follow(`/oidc/auth?${second}`)
    assert.match(again.location!, /^http:\/\/journal\.test\/auth\/callback\?code=/)
  })
})

import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { createPersonalToken } from '#services/tokens'
import { app, member } from '#tests/helpers/fixtures'
import { callTool } from '#tests/helpers/mcp'

const basic = (id: string, secret: string) =>
  `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`

test.group('API for apps', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('discovery lists the apps with their manifests', async ({ client, assert }) => {
    await app('basket')
    const response = await client.get('/.well-known/household.json')
    response.assertStatus(200)
    assert.equal(response.body().hub.issuer, 'http://localhost:3331')
    assert.equal(response.body().apps[0].manifest.id, 'basket')
  })

  test('introspection shows an app only its own scopes', async ({ client, assert }) => {
    const { account } = await member()
    const { app: basket, secret } = await app('basket')
    await app('journal')
    const { token } = await createPersonalToken(account, {
      name: 'phone',
      scopes: ['basket:write', 'journal:read'],
    })

    const response = await client
      .post('/api/introspect')
      .header('authorization', basic(basket.id, secret))
      .form({ token })
    assert.containSubset(response.body(), {
      active: true,
      sub: String(account.id),
      scope: 'basket:write',
    })

    const bad = await client
      .post('/api/introspect')
      .header('authorization', basic('basket', 'wrong'))
      .form({ token })
    bad.assertStatus(401)
  })

  test('introspection: a token without any of the app scopes is inactive', async ({
    client,
    assert,
  }) => {
    const { account } = await member()
    const { secret } = await app('basket')
    const { token } = await createPersonalToken(account, { name: 'x', scopes: ['hub:read'] })
    const response = await client
      .post('/api/introspect')
      .header('authorization', basic('basket', secret))
      .form({ token })
    assert.deepEqual(response.body(), { active: false })
  })

  test('people, for apps', async ({ client, assert }) => {
    const { person } = await member({ name: 'Ana' })
    const { secret } = await app('basket')
    const response = await client
      .get('/api/people')
      .header('authorization', basic('basket', secret))
    assert.deepEqual(response.body(), [
      { id: person.id, name: 'Ana', isChild: false, uri: `hh://hub/person/${person.id}` },
    ])
    const anonymous = await client.get('/api/people')
    anonymous.assertStatus(401)
  })

  test('opening a link goes to its page', async ({ client }) => {
    await app('journal')
    const response = await client
      .get('/links/open')
      .qs({ uri: 'hh://journal/entry/48' })
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', 'http://journal.test/entries/48')
  })
})

test.group('Hub MCP server', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('lists apps and people for a hub token', async ({ client, assert }) => {
    const { account, person } = await member({ name: 'Ana' })
    await app('journal', 'private')
    const { token } = await createPersonalToken(account, { name: 'mcp', scopes: ['hub:read'] })
    const apps = await callTool(client, token, 'list_apps')
    assert.containSubset(apps.data, [
      { id: 'journal', sensitivity: 'private', mcp: 'http://journal.test/mcp' },
    ])
    const people = await callTool(client, token, 'list_people')
    assert.equal(people.data[0].id, person.id)
    const link = await callTool(client, token, 'resolve_link', {
      uri: `hh://hub/person/${person.id}`,
    })
    assert.equal(link.data.title, 'Ana')
  })

  test("won't resolve links into apps the client can't read", async ({ client, assert }) => {
    const { account } = await member()
    await app('journal', 'private')
    const { token } = await createPersonalToken(account, { name: 'mcp', scopes: ['hub:read'] })
    const result = await callTool(client, token, 'resolve_link', { uri: 'hh://journal/entry/1' })
    assert.isTrue(result.isError)
    assert.include(result.text, 'may not read Journal')
  })

  test('refuses tokens without hub:read', async ({ client }) => {
    const { account } = await member()
    await app('basket')
    const { token } = await createPersonalToken(account, { name: 'x', scopes: ['basket:read'] })
    const response = await client
      .post('/mcp')
      .header('Accept', 'application/json, text/event-stream')
      .bearerToken(token)
      .json({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    response.assertStatus(403)
  })
})

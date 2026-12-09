import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, personalToken } from '@household/kit/testing'
import { callTool, mcpRequest } from '#tests/helpers/mcp'
import Entry from '#models/entry'

/** What the household standard asks of the app (docs/standards/household-app.md) */
test.group('Household standard', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('serves its manifest', async ({ client, assert }) => {
    const response = await client.get('/.well-known/household-app.json')
    response.assertStatus(200)
    const manifest = response.body()
    assert.equal(manifest.id, 'journal')
    assert.equal(manifest.mcp.url, 'http://localhost:3351/mcp')
    assert.deepEqual(Object.keys(manifest.auth.scopes), ['journal:read', 'journal:write'])
    assert.equal(manifest.auth.sensitivity, 'private')
    assert.equal(manifest.links.types[0].web, 'http://localhost:3351/entries/{id}')
  })

  test('sends MCP clients without a token to the hub', async ({ client, assert }) => {
    const response = await mcpRequest(client, null, 'tools/list')
    response.assertStatus(401)
    assert.include(
      response.header('www-authenticate'),
      'resource_metadata="http://localhost:3351/.well-known/oauth-protected-resource/mcp"'
    )
    const metadata = await client.get('/.well-known/oauth-protected-resource/mcp')
    assert.equal(metadata.body().resource, 'http://localhost:3351/mcp')
    const root = await client.get('/.well-known/oauth-protected-resource')
    assert.equal(root.body().resource, 'http://localhost:3351')
    assert.deepEqual(metadata.body().authorization_servers, ['http://hub.test'])
  })

  test('refuses a token for another app', async ({ client }) => {
    const token = await accessToken({ audience: 'http://localhost:3350' })
    const response = await mcpRequest(client, token, 'tools/list')
    response.assertStatus(401)
  })

  test("refuses a token without this app's scopes", async ({ client }) => {
    const token = await accessToken({ scopes: ['other:read'] })
    const response = await mcpRequest(client, token, 'tools/list')
    response.assertStatus(403)
  })

  test('shows read-only clients only read tools', async ({ client, assert }) => {
    const token = await accessToken({ scopes: ['journal:read'] })
    const response = await mcpRequest(client, token, 'tools/list')
    const names = response.body().result.tools.map((t: { name: string }) => t.name)
    assert.sameMembers(names, [
      'get_guidelines',
      'list_entries',
      'get_entry',
      'search_entries',
      'list_tags',
      'list_people',
      'list_facets',
      'list_fact_types',
      'list_threads',
      'get_thread',
      'export_entries',
    ])
    const refused = await callTool(client, token, 'write_entry', { facet: 'other', body: 'Nope' })
    assert.isTrue(refused.isError)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('takes a personal token, in the header or the path', async ({ client, assert }) => {
    const token = personalToken()
    const added = await callTool(client, token, 'write_entry', {
      facet: 'other',
      body: 'A quiet day.',
    })
    assert.equal(added.data.uri, `hh://journal/entry/${added.data.id}`)
    assert.equal(added.data.author, 'person-1')

    const viaPath = await client
      .post(`/mcp/${token}`)
      .header('Accept', 'application/json, text/event-stream')
      .json({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    viaPath.assertStatus(200)
  })

  test('summarises its links, as an endpoint and as MCP resources', async ({ client, assert }) => {
    const token = await accessToken()
    const added = await callTool(client, token, 'write_entry', {
      facet: 'other',
      day: '2037-03-01',
      title: 'Bread',
      body: 'Baked sourdough.\nIt rose.',
    })

    const summary = await client
      .get('/links/summary')
      .qs({ uri: added.data.uri })
      .bearerToken(token)
    summary.assertStatus(200)
    assert.containSubset(summary.body(), {
      type: 'entry',
      title: 'Bread',
      summary: 'Baked sourdough.',
      date: '2037-03-01',
      people: ['person-1'],
      url: `http://localhost:3351/entries/${added.data.id}`,
    })

    const missing = await client
      .get('/links/summary')
      .qs({ uri: 'hh://journal/entry/999' })
      .bearerToken(token)
    missing.assertStatus(404)

    const resource = await mcpRequest(client, token, 'resources/read', { uri: added.data.uri })
    assert.equal(JSON.parse(resource.body().result.contents[0].text).title, 'Bread')
  })
})

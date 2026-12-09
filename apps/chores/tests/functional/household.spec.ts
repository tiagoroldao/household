import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, personalToken } from '@household/kit/testing'
import { callTool, mcpRequest } from '#tests/helpers/mcp'

/** What the household standard asks of the app (docs/standards/household-app.md) */
test.group('Household standard', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('serves its manifest', async ({ client, assert }) => {
    const response = await client.get('/.well-known/household-app.json')
    response.assertStatus(200)
    const manifest = response.body()
    assert.equal(manifest.id, 'chores')
    assert.equal(manifest.mcp.url, 'http://localhost:3361/mcp')
    assert.deepEqual(Object.keys(manifest.auth.scopes), ['chores:read', 'chores:write'])
    assert.equal(manifest.links.types[0].web, 'http://localhost:3361/chores/{id}')
  })

  test('sends MCP clients without a token to the hub', async ({ client, assert }) => {
    const response = await mcpRequest(client, null, 'tools/list')
    response.assertStatus(401)
    assert.include(
      response.header('www-authenticate'),
      'resource_metadata="http://localhost:3361/.well-known/oauth-protected-resource/mcp"'
    )
    const metadata = await client.get('/.well-known/oauth-protected-resource/mcp')
    assert.equal(metadata.body().resource, 'http://localhost:3361/mcp')
    const root = await client.get('/.well-known/oauth-protected-resource')
    assert.equal(root.body().resource, 'http://localhost:3361')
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
    const token = await accessToken({ scopes: ['chores:read'] })
    const response = await mcpRequest(client, token, 'tools/list')
    const names = response.body().result.tools.map((t: { name: string }) => t.name)
    assert.includeMembers(names, [
      'get_guidelines',
      'list_chores',
      'get_chore',
      'chore_history',
      'list_categories',
    ])
    for (const write of [
      'create_chore',
      'update_chore',
      'complete_chore',
      'skip_chore',
      'archive_chore',
      'delete_chore',
      'create_category',
      'rename_category',
      'delete_category',
    ]) {
      assert.notInclude(names, write)
    }
    const refused = await callTool(client, token, 'create_chore', {
      title: 'Nope',
      schedule: { kind: 'every', count: 2, unit: 'days', fromLastDone: true },
    })
    assert.isTrue(refused.isError)
  })

  test('takes a personal token, in the header or the path', async ({ client, assert }) => {
    const token = personalToken()
    const added = await callTool(client, token, 'create_chore', {
      title: 'Water the plants',
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
    })
    assert.equal(added.data.uri, `hh://chores/chore/${added.data.id}`)

    const viaPath = await client
      .post(`/mcp/${token}`)
      .header('Accept', 'application/json, text/event-stream')
      .json({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    viaPath.assertStatus(200)
  })

  test('summarises its links, as an endpoint and as MCP resources', async ({ client, assert }) => {
    const token = await accessToken()
    const added = await callTool(client, token, 'create_chore', {
      title: 'Take out the bins',
      assignee: 'person-2',
      schedule: { kind: 'weekly', weekdays: ['mon'] },
    })

    const summary = await client
      .get('/links/summary')
      .qs({ uri: added.data.uri })
      .bearerToken(token)
    summary.assertStatus(200)
    assert.containSubset(summary.body(), {
      type: 'chore',
      title: 'Take out the bins',
      people: ['person-2'],
      url: `http://localhost:3361/chores/${added.data.id}`,
    })
    assert.match(summary.body().summary, /^Ana, every Mon; due /)

    const missing = await client
      .get('/links/summary')
      .qs({ uri: 'hh://chores/chore/999' })
      .bearerToken(token)
    missing.assertStatus(404)

    const resource = await mcpRequest(client, token, 'resources/read', { uri: added.data.uri })
    assert.equal(JSON.parse(resource.body().result.contents[0].text).title, 'Take out the bins')
  })
})

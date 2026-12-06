import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, memberSession, personalToken } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import LoggedCall from '#models/logged_call'

/** A private app logs every MCP read and write (standard, 5.4) */
test.group('Access log', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('logs reads and writes, with who and which client, but not the words', async ({
    client,
    assert,
  }) => {
    const token = await accessToken({ clientId: 'claude-ai' })
    const written = await callTool(client, token, 'write_entry', {
      facet: 'other',
      day: '2037-04-01',
      title: 'Dear diary',
      body: 'Something only I know',
      tags: ['private-stuff'],
    })
    await callTool(client, token, 'list_entries', { tag: 'private-stuff' })
    await client.get('/links/summary').qs({ uri: written.data.uri }).bearerToken(token)

    const calls = await LoggedCall.query().orderBy('id')
    assert.deepEqual(
      calls.map((c) => [c.tool, Boolean(c.write)]),
      [
        ['write_entry', true],
        ['list_entries', false],
        ['read_link', false],
      ]
    )
    assert.containSubset(calls[0], {
      actorSub: 'account-1',
      personId: 'person-1',
      clientId: 'claude-ai',
    })
    const args = JSON.parse(calls[0].args)
    assert.deepEqual(args, {
      facet: 'other',
      day: '2037-04-01',
      title: '(10 characters)',
      body: '(21 characters)',
      tags: ['private-stuff'],
      visibility: 'private',
    })
    assert.notInclude(calls[0].args, 'only I know')
    assert.deepEqual(JSON.parse(calls[2].args), { uri: written.data.uri })
  })

  test('logs refused calls too', async ({ client, assert }) => {
    const token = await accessToken({ person: 'person-2' })
    await callTool(client, token, 'get_entry', { id: 999 })
    const call = await LoggedCall.firstOrFail()
    assert.equal(call.tool, 'get_entry')
    assert.equal(call.personId, 'person-2')
  })

  test('shows each member the calls made for them', async ({ client, assert }) => {
    await callTool(client, personalToken(), 'list_tags')
    await callTool(client, await accessToken({ person: 'person-2' }), 'list_entries')

    const page = await client.get('/access-log').withSession(memberSession()).withInertia()
    page.assertStatus(200)
    const calls = page.inertiaProps.calls as any[]
    assert.lengthOf(calls, 1)
    assert.containSubset(calls[0], { tool: 'list_tags', write: false, clientId: 'pat:test' })
  })

  test("doesn't log the app's own pages", async ({ client, assert }) => {
    await client.get('/').withSession(memberSession())
    assert.lengthOf(await LoggedCall.all(), 0)
  })
})

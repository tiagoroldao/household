import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, memberSession } from '@household/kit/testing'
import { callTool, mcpRequest } from '#tests/helpers/mcp'
import Entry from '#models/entry'

/** A private entry is its author's only: MCP, pages and link summaries */
test.group('Visibility', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  async function entries() {
    const secret = await Entry.create({
      author: 'person-1',
      day: '2037-02-01',
      body: 'Secret plans',
      visibility: 'private',
      tags: ['secret'],
      people: [],
      links: [],
    })
    const shared = await Entry.create({
      author: 'person-1',
      day: '2037-02-02',
      body: 'Shared news',
      visibility: 'household',
      tags: ['news'],
      people: [],
      links: [],
    })
    return { secret, shared }
  }

  test("another member can't read a private entry over MCP", async ({ client, assert }) => {
    const { secret, shared } = await entries()
    const other = await accessToken({ person: 'person-2', sub: 'account-2' })

    const listed = await callTool(client, other, 'list_entries')
    assert.deepEqual(
      listed.data.map((e: any) => e.id),
      [shared.id]
    )
    const got = await callTool(client, other, 'get_entry', { id: secret.id })
    assert.isTrue(got.isError)
    assert.include(got.text, `No entry ${secret.id}`)
    const found = await callTool(client, other, 'search_entries', { query: 'plans' })
    assert.deepEqual(found.data, [])
    const tags = await callTool(client, other, 'list_tags')
    assert.deepEqual(tags.data, [{ tag: 'news', count: 1 }])
    const filtered = await callTool(client, other, 'list_entries', { visibility: 'private' })
    assert.deepEqual(filtered.data, [])

    const author = await accessToken()
    const own = await callTool(client, author, 'list_entries')
    assert.lengthOf(own.data, 2)
  })

  test("another member can't change or delete an entry, even a shared one", async ({
    client,
    assert,
  }) => {
    const { secret, shared } = await entries()
    const other = await accessToken({ person: 'person-2' })

    const hidden = await callTool(client, other, 'update_entry', { id: secret.id, body: 'Mine' })
    assert.include(hidden.text, `No entry ${secret.id}`)
    const notTheirs = await callTool(client, other, 'update_entry', { id: shared.id, body: 'x' })
    assert.include(notTheirs.text, 'Only its author')
    const deleted = await callTool(client, other, 'delete_entry', { id: shared.id })
    assert.isTrue(deleted.isError)

    await secret.refresh()
    await shared.refresh()
    assert.equal(secret.body, 'Secret plans')
    assert.equal(shared.body, 'Shared news')
  })

  test("link summaries and resources don't show a private entry to others", async ({
    client,
    assert,
  }) => {
    const { secret, shared } = await entries()
    const other = await accessToken({ person: 'person-2' })
    const uri = `hh://journal/entry/${secret.id}`

    const summary = await client.get('/links/summary').qs({ uri }).bearerToken(other)
    summary.assertStatus(404)
    const resource = await mcpRequest(client, other, 'resources/read', { uri })
    assert.exists(resource.body().error)

    const sharedSummary = await client
      .get('/links/summary')
      .qs({ uri: `hh://journal/entry/${shared.id}` })
      .bearerToken(other)
    sharedSummary.assertStatus(200)

    const own = await client
      .get('/links/summary')
      .qs({ uri })
      .bearerToken(await accessToken())
    own.assertStatus(200)
    assert.equal(own.body().summary, 'Secret plans')
  })

  test("pages don't show another member's private entry", async ({ client, assert }) => {
    const { secret, shared } = await entries()
    const session = memberSession({ personId: 'person-2', sub: 'account-2' })

    const index = await client.get('/').withSession(session).withInertia()
    assert.deepEqual(
      index.inertiaProps.entries.map((e: any) => e.id),
      [shared.id]
    )
    const page = await client.get(`/entries/${secret.id}`).withSession(session).withInertia()
    page.assertStatus(404)
    const edit = await client.get(`/entries/${secret.id}/edit`).withSession(session)
    edit.assertStatus(404)

    const sharedPage = await client.get(`/entries/${shared.id}`).withSession(session).withInertia()
    sharedPage.assertStatus(200)
    assert.isFalse(sharedPage.inertiaProps.mine)

    await client
      .put(`/entries/${shared.id}`)
      .withSession(session)
      .withCsrfToken()
      .form({ body: 'Changed', visibility: 'household' })
    await shared.refresh()
    assert.equal(shared.body, 'Shared news')
  })
})

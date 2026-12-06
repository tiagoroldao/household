import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Entry from '#models/entry'

const parent = () => accessToken()
const otherParent = () => accessToken({ person: 'person-2', sub: 'account-2' })
const child = () => accessToken({ person: 'person-3', sub: 'account-3' })

/** Threads: one episode, written by whoever may see it */
test.group('Threads', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  async function feverThread(client: any) {
    const opened = await callTool(client, await parent(), 'open_thread', {
      title: 'Ana’s fever',
      facet: 'health',
      visibility: 'adults',
      people: ['person-3'],
      startDay: '2037-03-10',
    })
    return opened.data
  }

  test('both parents add entries; the thread lists them oldest first', async ({
    client,
    assert,
  }) => {
    const thread = await feverThread(client)
    assert.containSubset(thread, {
      uri: `hh://journal/thread/${thread.id}`,
      status: 'open',
      createdBy: 'person-1',
      entryCount: 0,
    })

    const first = await callTool(client, await parent(), 'write_entry', {
      facet: 'health',
      day: '2037-03-10',
      body: 'Hot since lunch',
      visibility: 'adults',
      threadId: thread.id,
    })
    assert.deepEqual(first.data.thread, {
      id: thread.id,
      uri: thread.uri,
      title: 'Ana’s fever',
      status: 'open',
    })
    await callTool(client, await otherParent(), 'write_entry', {
      facet: 'health',
      day: '2037-03-11',
      at: '02:00',
      body: 'Woke up, gave the second dose',
      visibility: 'adults',
      threadId: thread.id,
    })
    // A private entry in the thread stays its author's
    await callTool(client, await otherParent(), 'write_entry', {
      facet: 'health',
      day: '2037-03-11',
      body: 'Exhausted',
      threadId: thread.id,
    })

    const got = await callTool(client, await parent(), 'get_thread', { id: thread.id })
    assert.equal(got.data.entryCount, 2)
    assert.deepEqual(
      got.data.entries.map((e: any) => e.body),
      ['Hot since lunch', 'Woke up, gave the second dose']
    )
    const listed = await callTool(client, await otherParent(), 'list_entries', {
      threadId: thread.id,
    })
    assert.lengthOf(listed.data, 3)
  })

  test("a child can't see an adults thread, nor write into it", async ({ client, assert }) => {
    const thread = await feverThread(client)
    const listed = await callTool(client, await child(), 'list_threads')
    assert.deepEqual(listed.data, [])
    const written = await callTool(client, await child(), 'write_entry', {
      facet: 'health',
      body: 'Me',
      threadId: thread.id,
    })
    assert.include(written.text, `No thread ${thread.id}`)
  })

  test('closing ends it on its latest entry; only who opened it changes who sees it', async ({
    client,
    assert,
  }) => {
    const thread = await feverThread(client)
    await callTool(client, await otherParent(), 'write_entry', {
      facet: 'health',
      day: '2037-03-13',
      body: 'Fine again',
      visibility: 'adults',
      threadId: thread.id,
    })
    const closed = await callTool(client, await otherParent(), 'update_thread', {
      id: thread.id,
      status: 'closed',
    })
    assert.containSubset(closed.data, { status: 'closed', endDay: '2037-03-13' })

    const visibility = await callTool(client, await otherParent(), 'update_thread', {
      id: thread.id,
      visibility: 'household',
    })
    assert.include(visibility.text, 'Only who opened a thread')

    const reopened = await callTool(client, await parent(), 'update_thread', {
      id: thread.id,
      status: 'open',
    })
    assert.containSubset(reopened.data, { status: 'open', endDay: null })
  })

  test('deleting a thread keeps its entries, in no thread', async ({ client, assert }) => {
    const thread = await feverThread(client)
    const written = await callTool(client, await parent(), 'write_entry', {
      facet: 'health',
      body: 'Hot',
      threadId: thread.id,
    })
    const refused = await callTool(client, await otherParent(), 'delete_thread', { id: thread.id })
    assert.include(refused.text, 'Only who opened a thread')
    await callTool(client, await parent(), 'delete_thread', { id: thread.id })
    const entry = await Entry.findOrFail(written.data.id)
    assert.isNull(entry.threadId)
  })

  test('summarises a thread as a link', async ({ client, assert }) => {
    const thread = await feverThread(client)
    const summary = await client
      .get('/links/summary')
      .qs({ uri: thread.uri })
      .bearerToken(await otherParent())
    summary.assertStatus(200)
    assert.containSubset(summary.body(), {
      type: 'thread',
      title: 'Ana’s fever',
      summary: '0 entries, since 2037-03-10 (open)',
    })
  })
})

/** Moving records into an app made for them */
test.group('Extraction', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('exports entries not moved yet, with facts and threads, and marks them', async ({
    client,
    assert,
  }) => {
    const token = await parent()
    const opened = await callTool(client, token, 'open_thread', {
      title: 'Fever',
      facet: 'health',
    })
    const fever = await callTool(client, token, 'write_entry', {
      facet: 'health',
      day: '2037-03-10',
      body: '38.6',
      people: ['person-3'],
      threadId: opened.data.id,
      facts: [{ type: 'health.temperature', data: { value: 38.6, unit: 'C' } }],
    })
    await callTool(client, token, 'write_entry', { facet: 'travel', body: 'Beach' })

    const exported = await callTool(client, token, 'export_entries', { facet: 'health' })
    assert.containSubset(exported.data, {
      count: 1,
      truncated: false,
      entries: [{ id: fever.data.id, body: '38.6', facts: [{ type: 'health.temperature' }] }],
      threads: [{ id: opened.data.id, title: 'Fever' }],
    })

    const marked = await callTool(client, token, 'mark_extracted', {
      uri: fever.data.uri,
      to: 'hh://health/episode/3',
    })
    assert.equal(marked.data.extractedTo, 'hh://health/episode/3')
    await callTool(client, token, 'mark_extracted', {
      uri: opened.data.uri,
      to: 'hh://health/episode/3',
    })

    const again = await callTool(client, token, 'export_entries', { facet: 'health' })
    assert.equal(again.data.count, 0)
    const moved = await callTool(client, token, 'list_entries', { extracted: true })
    assert.deepEqual(
      moved.data.map((e: any) => e.id),
      [fever.data.id]
    )
  })

  test('refuses marks by others, or into the journal itself', async ({ client, assert }) => {
    const written = await callTool(client, await parent(), 'write_entry', {
      facet: 'health',
      body: 'x',
      visibility: 'household',
    })
    const other = await callTool(client, await otherParent(), 'mark_extracted', {
      uri: written.data.uri,
      to: 'hh://health/episode/1',
    })
    assert.include(other.text, 'Only its author')
    const self = await callTool(client, await parent(), 'mark_extracted', {
      uri: written.data.uri,
      to: 'hh://journal/entry/9',
    })
    assert.include(self.text, 'not to the journal')
  })
})

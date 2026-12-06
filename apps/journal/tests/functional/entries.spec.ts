import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Entry from '#models/entry'

/** Writing, changing, finding and deleting entries through MCP */
test.group('Entries over MCP', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('writes an entry: private by default, links from the body kept', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const written = await callTool(client, token, 'write_entry', {
      facet: 'other',
      day: '2037-05-02',
      body: 'Market with Ana, receipt at hh://basket/trip/12.',
      people: ['person-3'],
      tags: ['Market', '#family', 'market'],
      links: ['hh://chores/chore/4'],
    })
    assert.isFalse(written.isError, written.text)
    assert.containSubset(written.data, {
      author: 'person-1',
      day: '2037-05-02',
      title: null,
      visibility: 'private',
      people: ['person-3'],
      tags: ['market', 'family'],
      links: ['hh://basket/trip/12', 'hh://chores/chore/4'],
      names: { 'person-1': 'Test Member', 'person-3': 'Child' },
    })
  })

  test('refuses unknown people and links that are not hh://', async ({ client, assert }) => {
    const token = await accessToken()
    const person = await callTool(client, token, 'write_entry', {
      facet: 'other',
      body: 'Hi',
      people: ['nobody'],
    })
    assert.include(person.text, 'Unknown person id: nobody')
    const link = await callTool(client, token, 'write_entry', {
      facet: 'other',
      body: 'Hi',
      links: ['hh://not a link'],
    })
    assert.isTrue(link.isError)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('defaults the day to today', async ({ client, assert }) => {
    const written = await callTool(client, await accessToken(), 'write_entry', {
      facet: 'other',
      body: 'Now',
    })
    assert.match(written.data.day, /^\d{4}-\d{2}-\d{2}$/)
  })

  test('updates only the fields given; explicit links survive a new body', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const written = await callTool(client, token, 'write_entry', {
      facet: 'other',
      day: '2037-05-02',
      title: 'Walk',
      body: 'See hh://basket/trip/1',
      tags: ['walk'],
      links: ['hh://chores/chore/4'],
    })
    const updated = await callTool(client, token, 'update_entry', {
      id: written.data.id,
      body: 'See hh://basket/trip/2',
      visibility: 'household',
    })
    assert.containSubset(updated.data, {
      title: 'Walk',
      day: '2037-05-02',
      body: 'See hh://basket/trip/2',
      visibility: 'household',
      tags: ['walk'],
      links: ['hh://basket/trip/2', 'hh://chores/chore/4'],
    })

    const untitled = await callTool(client, token, 'update_entry', {
      id: written.data.id,
      title: null,
    })
    assert.isNull(untitled.data.title)
    const stored = await Entry.findOrFail(written.data.id)
    assert.equal(stored.body, 'See hh://basket/trip/2')
  })

  test('lists entries newest day first, filtered by range, person, tag and visibility', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const write = (input: object) =>
      callTool(client, token, 'write_entry', { facet: 'other', ...input })
    await write({ day: '2037-01-01', body: 'One', tags: ['a'] })
    await write({ day: '2037-01-03', body: 'Three', people: ['person-3'], visibility: 'household' })
    await write({ day: '2037-01-02', body: 'Two', tags: ['a'], people: ['person-3'] })

    const bodies = async (args: object) => {
      const { data } = await callTool(client, token, 'list_entries', args)
      return data.map((e: any) => e.excerpt)
    }

    assert.deepEqual(await bodies({}), ['Three', 'Two', 'One'])
    assert.deepEqual(await bodies({ from: '2037-01-02', to: '2037-01-02' }), ['Two'])
    assert.deepEqual(await bodies({ person: 'person-3' }), ['Three', 'Two'])
    assert.deepEqual(await bodies({ tag: 'A' }), ['Two', 'One'])
    assert.deepEqual(await bodies({ visibility: 'household' }), ['Three'])
  })

  test('searches title, body and tags; every word must appear', async ({ client, assert }) => {
    const token = await accessToken()
    const write = (input: object) =>
      callTool(client, token, 'write_entry', { facet: 'other', ...input })
    await write({ day: '2037-01-01', title: 'Beach day', body: 'Sun and sand' })
    await write({ day: '2037-01-02', body: 'Rain all day', tags: ['beach'] })
    await write({ day: '2037-01-03', body: '100% tired' })

    const search = async (query: string) => {
      const { data } = await callTool(client, token, 'search_entries', { query })
      return data.map((e: any) => e.day)
    }

    assert.deepEqual(await search('beach'), ['2037-01-02', '2037-01-01'])
    assert.deepEqual(await search('beach sand'), ['2037-01-01'])
    assert.deepEqual(await search('100%'), ['2037-01-03'])
    assert.deepEqual(await search('0%'), ['2037-01-03'])
    assert.deepEqual(await search('%'), ['2037-01-03'])
  })

  test('lists tags, most used first', async ({ client, assert }) => {
    const token = await accessToken()
    await callTool(client, token, 'write_entry', { facet: 'other', body: 'x', tags: ['b', 'a'] })
    await callTool(client, token, 'write_entry', { facet: 'other', body: 'y', tags: ['b'] })
    const tags = await callTool(client, token, 'list_tags')
    assert.deepEqual(tags.data, [
      { tag: 'b', count: 2 },
      { tag: 'a', count: 1 },
    ])
  })

  test('gets and deletes an entry', async ({ client, assert }) => {
    const token = await accessToken()
    const written = await callTool(client, token, 'write_entry', {
      facet: 'other',
      body: 'Gone soon',
    })
    const got = await callTool(client, token, 'get_entry', { id: written.data.id })
    assert.equal(got.data.body, 'Gone soon')
    const deleted = await callTool(client, token, 'delete_entry', { id: written.data.id })
    assert.deepEqual(deleted.data, { deleted: written.data.id })
    assert.isNull(await Entry.find(written.data.id))
  })

  test('refuses writing for a token without a person', async ({ client, assert }) => {
    const token = await accessToken({ person: null })
    const refused = await callTool(client, token, 'write_entry', { facet: 'other', body: 'Whose?' })
    assert.isTrue(refused.isError)
    assert.lengthOf(await Entry.all(), 0)
  })
})

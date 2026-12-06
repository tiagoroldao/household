import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Fact from '#models/fact'
import LoggedCall from '#models/logged_call'

/** Facets and facts: what part of life an entry is about, and the structure it records */
test.group('Facets and facts', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  const fever = {
    facet: 'health',
    day: '2037-03-10',
    at: '14:00',
    body: 'Ana hot all afternoon, 38.6 at two. Gave her 5 ml of paracetamol.',
    people: ['person-3'],
    visibility: 'adults',
    facts: [
      { type: 'health.temperature', at: '14:00', data: { value: 38.6, unit: 'C', method: 'ear' } },
      {
        type: 'health.medication',
        at: '14:10',
        data: { name: 'paracetamol', dose: 5, unit: 'ml', reason: 'fever' },
      },
    ],
  }

  test('records facts, about the entry’s one person when not named', async ({ client, assert }) => {
    const written = await callTool(client, await accessToken(), 'write_entry', fever)
    assert.isFalse(written.isError, written.text)
    assert.containSubset(written.data, {
      facet: 'health',
      at: '14:00',
      visibility: 'adults',
      facts: [
        {
          type: 'health.temperature',
          label: 'Temperature',
          person: 'person-3',
          day: '2037-03-10',
          at: '14:00',
          data: { value: 38.6, unit: 'C', method: 'ear' },
          text: '38.6 °C (ear)',
        },
        { type: 'health.medication', text: 'paracetamol 5 ml for fever' },
      ],
      names: { 'person-3': 'Child' },
    })
  })

  test('refuses facts that don’t fit their type, or whose person is unclear', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const write = (facts: object[], people: string[] = []) =>
      callTool(client, token, 'write_entry', { facet: 'health', body: 'x', people, facts })

    const unclear = await write([{ type: 'health.symptom', data: { name: 'cough' } }])
    assert.include(unclear.text, 'is about a person: give its person')
    const several = await write(
      [{ type: 'health.symptom', data: { name: 'cough' } }],
      ['person-1', 'person-3']
    )
    assert.include(several.text, 'several')
    const missing = await write([{ type: 'health.temperature', person: 'person-3', data: {} }])
    assert.include(missing.text, 'health.temperature needs value')
    const choice = await write([
      { type: 'health.temperature', person: 'person-3', data: { value: 38, unit: 'K' } },
    ])
    assert.include(choice.text, 'unit is one of C, F')
    const unknown = await write([
      { type: 'milestone', person: 'person-3', data: { what: 'steps', colour: 'red' } },
    ])
    assert.include(unknown.text, 'has no field "colour"')
    const nobody = await write([{ type: 'milestone', person: 'nobody', data: { what: 'steps' } }])
    assert.include(nobody.text, 'Unknown person id: nobody')
    assert.lengthOf(await Fact.all(), 0)
  })

  test('lists by facet, fact type and the people facts are about; searches facts', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const write = (input: object) => callTool(client, token, 'write_entry', input)
    await write(fever)
    await write({ facet: 'travel', day: '2037-03-11', body: 'Beach' })
    await write({
      facet: 'milestones',
      day: '2037-03-12',
      body: 'First steps!',
      facts: [{ type: 'milestone', person: 'person-3', data: { what: 'first steps' } }],
    })

    const days = async (args: object) => {
      const { data } = await callTool(client, token, 'list_entries', args)
      return data.map((e: any) => e.day)
    }
    assert.deepEqual(await days({ facet: 'health' }), ['2037-03-10'])
    assert.deepEqual(await days({ factType: 'health' }), ['2037-03-10'])
    assert.deepEqual(await days({ factType: 'health.medication' }), ['2037-03-10'])
    assert.deepEqual(await days({ factType: 'milestone' }), ['2037-03-12'])
    // The milestone names the child only in its fact
    assert.deepEqual(await days({ person: 'person-3' }), ['2037-03-12', '2037-03-10'])

    const found = await callTool(client, token, 'search_entries', { query: 'paracetamol' })
    assert.deepEqual(
      found.data.map((e: any) => e.day),
      ['2037-03-10']
    )
    assert.notProperty(found.data[0], 'body')
    assert.include(found.data[0].excerpt, 'Ana hot')
  })

  test('replaces facts on update, and deletes them with the entry', async ({ client, assert }) => {
    const token = await accessToken()
    const written = await callTool(client, token, 'write_entry', fever)
    const updated = await callTool(client, token, 'update_entry', {
      id: written.data.id,
      at: null,
      facts: [{ type: 'health.temperature', data: { value: 37.2, unit: 'C' } }],
    })
    assert.isNull(updated.data.at)
    assert.deepEqual(
      updated.data.facts.map((f: any) => f.text),
      ['37.2 °C']
    )
    assert.lengthOf(await Fact.all(), 1)

    await callTool(client, token, 'delete_entry', { id: written.data.id })
    assert.lengthOf(await Fact.all(), 0)
  })

  test('moves facts that took the entry’s day or person when it changes', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const written = await callTool(client, token, 'write_entry', {
      ...fever,
      facts: [
        ...fever.facts,
        // Another day, and someone else: these stay
        { type: 'milestone', person: 'person-1', day: '2037-03-09', data: { what: 'x' } },
      ],
    })
    await callTool(client, token, 'update_entry', {
      id: written.data.id,
      day: '2037-03-11',
      people: ['person-2'],
    })
    const facts = await Fact.query().orderBy('id')
    assert.deepEqual(
      facts.map((f) => [f.type, f.day, f.person]),
      [
        ['health.temperature', '2037-03-11', 'person-2'],
        ['health.medication', '2037-03-11', 'person-2'],
        ['milestone', '2037-03-09', 'person-1'],
      ]
    )
  })

  test('logs facts by their types, not their values', async ({ client, assert }) => {
    await callTool(client, await accessToken(), 'write_entry', fever)
    const [call] = await LoggedCall.all()
    const args = JSON.parse(call.args)
    assert.equal(args.facts, '(2 facts: health.temperature, health.medication)')
  })

  test('describes facets and fact types for the model', async ({ client, assert }) => {
    const token = await accessToken()
    const people = await callTool(client, token, 'list_people')
    assert.deepInclude(people.data, { id: 'person-3', name: 'Child', isChild: true })
    const facets = await callTool(client, token, 'list_facets')
    assert.includeDeepMembers(
      facets.data.map((f: any) => f.facet),
      ['health', 'milestones', 'other']
    )
    const types = await callTool(client, token, 'list_fact_types', { facet: 'milestones' })
    assert.deepEqual(
      types.data.map((t: any) => t.type),
      ['milestone']
    )
  })
})

/** Adults: members who aren't children */
test.group('Adults visibility', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('adults see an adults entry; a child sees household ones only', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const write = (input: object) =>
      callTool(client, token, 'write_entry', { facet: 'health', ...input })
    const adults = await write({ body: 'Ana’s fever', visibility: 'adults' })
    const shared = await write({ body: 'Pancakes for everyone', visibility: 'household' })
    await write({ body: 'Mine' })

    const ids = async (person: string) => {
      const { data } = await callTool(
        client,
        await accessToken({ person, sub: `account-${person}` }),
        'list_entries'
      )
      return data.map((e: any) => e.id)
    }
    assert.deepEqual(await ids('person-2'), [shared.data.id, adults.data.id])
    assert.deepEqual(await ids('person-3'), [shared.data.id])

    const child = await accessToken({ person: 'person-3', sub: 'account-3' })
    const got = await callTool(client, child, 'get_entry', { id: adults.data.id })
    assert.include(got.text, `No entry ${adults.data.id}`)
  })
})

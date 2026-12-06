import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { memberSession } from '@household/kit/testing'
import Entry from '#models/entry'
import Thread from '#models/thread'
import Fact from '#models/fact'

test.group('Entry pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  const make = (fields: Partial<Entry>) =>
    Entry.create({
      author: 'person-1',
      day: '2037-01-01',
      body: 'Body',
      visibility: 'private',
      people: [],
      tags: [],
      links: [],
      ...fields,
    })

  test('sends visitors to sign in through the hub', async ({ client }) => {
    const response = await client.get('/').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/auth/login?next=%2F')
  })

  test('lists entries newest first, filtered by tag and person', async ({ client, assert }) => {
    await make({ day: '2037-01-01', body: 'Old', tags: ['school'] })
    await make({ day: '2037-01-05', body: 'New', people: ['person-3'] })

    const all = await client.get('/').withSession(memberSession()).withInertia()
    assert.deepEqual(
      all.inertiaProps.entries.map((e: any) => e.body),
      ['New', 'Old']
    )
    assert.deepEqual(all.inertiaProps.tags, [{ tag: 'school', count: 1 }])
    assert.lengthOf(all.inertiaProps.people, 3)

    const byTag = await client
      .get('/')
      .qs({ tag: 'school' })
      .withSession(memberSession())
      .withInertia()
    assert.deepEqual(
      byTag.inertiaProps.entries.map((e: any) => e.body),
      ['Old']
    )
    const byPerson = await client
      .get('/')
      .qs({ person: 'person-3' })
      .withSession(memberSession())
      .withInertia()
    assert.deepEqual(
      byPerson.inertiaProps.entries.map((e: any) => e.body),
      ['New']
    )
  })

  test('writes an entry from the form, as the signed-in member', async ({ client, assert }) => {
    const response = await client
      .post('/entries')
      .withSession(memberSession({ personId: 'person-2' }))
      .withCsrfToken()
      .json({
        day: '2037-06-01',
        title: '',
        body: 'Line one\nLine two hh://basket/trip/3',
        facet: 'school',
        visibility: 'household',
        tags: 'Holiday, #kids  kids',
        people: ['person-3'],
      })
      .redirects(0)
    const entry = await Entry.firstOrFail()
    response.assertHeader('location', `/entries/${entry.id}`)
    assert.containSubset(entry.serialize(), {
      author: 'person-2',
      day: '2037-06-01',
      title: null,
      visibility: 'household',
      tags: ['holiday', 'kids'],
      people: ['person-3'],
      links: ['hh://basket/trip/3'],
    })
  })

  test('shows form errors', async ({ client, assert }) => {
    const response = await client
      .post('/entries')
      .withSession(memberSession())
      .withCsrfToken()
      .form({ body: '', visibility: 'everyone' })
      .redirects(0)
    response.assertStatus(302)
    assert.lengthOf(await Entry.all(), 0)
  })

  test('shows an entry to its author, who may change it', async ({ client, assert }) => {
    const entry = await make({ body: 'Mine' })
    const page = await client.get(`/entries/${entry.id}`).withSession(memberSession()).withInertia()
    page.assertStatus(200)
    assert.equal(page.inertiaProps.entry.body, 'Mine')
    assert.isTrue(page.inertiaProps.mine)
  })

  test('edits an entry: the form replaces people and tags', async ({ client, assert }) => {
    const entry = await make({ tags: ['old'], people: ['person-3'] })
    await client.put(`/entries/${entry.id}`).withSession(memberSession()).withCsrfToken().form({
      day: '2037-01-02',
      body: 'Changed',
      facet: 'home',
      visibility: 'private',
      tags: 'new',
    })
    await entry.refresh()
    assert.containSubset(entry.serialize(), {
      day: '2037-01-02',
      body: 'Changed',
      tags: ['new'],
      people: [],
    })
  })

  test('writes, changes and removes facts from the form', async ({ client, assert }) => {
    const session = memberSession()
    await client.post('/entries').withSession(session).withCsrfToken().form({
      'day': '2037-03-10',
      'body': 'Fever',
      'facet': 'health',
      'visibility': 'adults',
      'people[]': 'person-3',
      'facts[0][type]': 'health.temperature',
      'facts[0][person]': 'person-3',
      'facts[0][day]': '2037-03-10',
      'facts[0][at]': '14:00',
      'facts[0][data][value]': '38.6',
      'facts[0][data][unit]': 'C',
      'facts[0][data][method]': '',
      'facts[1][type]': 'health.symptom',
      'facts[1][person]': '',
      'facts[1][day]': '2037-03-10',
      'facts[1][data][name]': 'cough',
    })
    const entry = await Entry.firstOrFail()
    const facts = await Fact.query().orderBy('id')
    assert.deepEqual(
      facts.map((f) => [f.type, f.person, f.at, f.data]),
      [
        ['health.temperature', 'person-3', '14:00', { value: 38.6, unit: 'C' }],
        ['health.symptom', 'person-3', null, { name: 'cough' }],
      ]
    )

    const edit = await client.get(`/entries/${entry.id}/edit`).withSession(session).withInertia()
    assert.lengthOf(edit.inertiaProps.entry.facts, 2)

    // The form sends the facts it still has: one changed, one removed
    await client.put(`/entries/${entry.id}`).withSession(session).withCsrfToken().form({
      'day': '2037-03-10',
      'body': 'Fever',
      'facet': 'health',
      'visibility': 'adults',
      'people[]': 'person-3',
      'facts[0][type]': 'health.temperature',
      'facts[0][person]': 'person-3',
      'facts[0][day]': '2037-03-10',
      'facts[0][data][value]': '37.9',
      'facts[0][data][unit]': 'C',
    })
    const left = await Fact.all()
    assert.deepEqual(
      left.map((f) => f.data),
      [{ value: 37.9, unit: 'C' }]
    )

    await client.put(`/entries/${entry.id}`).withSession(session).withCsrfToken().form({
      day: '2037-03-10',
      body: 'Fever',
      facet: 'health',
      visibility: 'adults',
    })
    assert.lengthOf(await Fact.all(), 0)
  })

  test('shows a fact the rules refuse as the form’s error, saving nothing', async ({
    client,
    assert,
  }) => {
    const response = await client
      .post('/entries')
      .withSession(memberSession())
      .withCsrfToken()
      .form({
        'body': 'Fever',
        'facet': 'health',
        'visibility': 'private',
        'facts[0][type]': 'health.temperature',
        'facts[0][person]': 'person-3',
        'facts[0][data][unit]': 'C',
      })
      .redirects(0)
    response.assertStatus(302)
    response.assertFlashMessage('inputErrorsBag', {
      facts: ['facts[0]: health.temperature needs value'],
    })
    assert.lengthOf(await Entry.all(), 0)
  })

  test('deletes an entry', async ({ client, assert }) => {
    const entry = await make({})
    await client.delete(`/entries/${entry.id}`).withSession(memberSession()).withCsrfToken()
    assert.isNull(await Entry.find(entry.id))
  })
})

test.group('Thread pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('opens a thread, adds an entry in it, closes it', async ({ client, assert }) => {
    const session = memberSession()
    const opened = await client
      .post('/threads')
      .withSession(session)
      .withCsrfToken()
      .json({
        title: 'Fever',
        facet: 'health',
        visibility: 'adults',
        people: ['person-3'],
        startDay: '2037-03-10',
      })
      .redirects(0)
    opened.assertStatus(302)
    const thread = await Thread.firstOrFail()

    const form = await client
      .get('/entries/new')
      .qs({ thread: thread.id })
      .withSession(session)
      .withInertia()
    assert.equal(form.inertiaProps.threadId, thread.id)
    assert.deepEqual(form.inertiaProps.threads, [{ id: thread.id, title: 'Fever' }])

    await client
      .post('/entries')
      .withSession(session)
      .withCsrfToken()
      .json({
        day: '2037-03-11',
        at: '08:30',
        body: 'Still hot',
        facet: 'health',
        visibility: 'adults',
        threadId: thread.id,
      })
      .redirects(0)

    const shown = await client.get(`/threads/${thread.id}`).withSession(session).withInertia()
    assert.containSubset(shown.inertiaProps.thread, {
      title: 'Fever',
      entryCount: 1,
      entries: [{ body: 'Still hot', at: '08:30' }],
    })
    assert.isTrue(shown.inertiaProps.mine)

    await client
      .put(`/threads/${thread.id}`)
      .withSession(session)
      .withCsrfToken()
      .json({ status: 'closed' })
      .redirects(0)
    await thread.refresh()
    assert.equal(thread.status, 'closed')
    assert.equal(thread.endDay, '2037-03-11')

    const listed = await client.get('/threads').withSession(session).withInertia()
    assert.lengthOf(listed.inertiaProps.threads, 1)
  })
})

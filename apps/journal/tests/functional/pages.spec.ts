import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { memberSession } from '@household/kit/testing'
import Entry from '#models/entry'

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
    await client
      .put(`/entries/${entry.id}`)
      .withSession(memberSession())
      .withCsrfToken()
      .form({ day: '2037-01-02', body: 'Changed', visibility: 'private', tags: 'new' })
    await entry.refresh()
    assert.containSubset(entry.serialize(), {
      day: '2037-01-02',
      body: 'Changed',
      tags: ['new'],
      people: [],
    })
  })

  test('deletes an entry', async ({ client, assert }) => {
    const entry = await make({})
    await client.delete(`/entries/${entry.id}`).withSession(memberSession()).withCsrfToken()
    assert.isNull(await Entry.find(entry.id))
  })
})

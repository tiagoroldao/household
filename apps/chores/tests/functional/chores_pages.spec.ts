import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { memberSession } from '@household/kit/testing'
import Chore from '#models/chore'
import Completion from '#models/completion'
import { today } from '#services/chores'
import { addDays } from '#shared/days'
import type { Schedule } from '#shared/schedules'

function makeChore(values: { title?: string; schedule: Schedule; nextDue: string | null }) {
  return Chore.create({
    title: values.title ?? 'Water the plants',
    assignee: null,
    schedule: values.schedule,
    nextDue: values.nextDue,
    archivedAt: null,
  })
}

test.group('Chores pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('sends visitors to sign in through the hub', async ({ client }) => {
    const response = await client.get('/').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/auth/login?next=%2F')
  })

  test('Today shows overdue, due today and the next 7 days', async ({ client, assert }) => {
    const day = today()
    const every = { kind: 'every', count: 14, unit: 'days', fromLastDone: true } as const
    await makeChore({ title: 'Overdue', schedule: every, nextDue: addDays(day, -3) })
    await makeChore({ title: 'Today', schedule: every, nextDue: day })
    await makeChore({ title: 'Soon', schedule: every, nextDue: addDays(day, 7) })
    await makeChore({ title: 'Later', schedule: every, nextDue: addDays(day, 8) })

    const response = await client.get('/').withSession(memberSession()).withInertia()
    response.assertStatus(200)
    const { board, people } = response.inertiaProps as any
    const titles = (chores: { title: string }[]) => chores.map((c) => c.title)
    assert.deepEqual(titles(board.overdue), ['Overdue'])
    assert.deepEqual(titles(board.dueToday), ['Today'])
    assert.deepEqual(titles(board.upcoming), ['Soon'])
    assert.deepEqual(
      people.map((p: { id: string }) => p.id),
      ['person-1', 'person-2']
    )
  })

  test('completes a chore for the person chosen', async ({ client, assert }) => {
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    const response = await client
      .post(`/chores/${chore.id}/complete`)
      .withSession(memberSession({ personId: 'person-1' }))
      .withCsrfToken()
      .form({ personId: 'person-2' })
      .redirects(0)
    response.assertStatus(302)

    const completion = await Completion.findByOrFail('chore_id', chore.id)
    assert.equal(completion.personId, 'person-2')
    assert.equal(completion.recordedBy, 'person-1')
    assert.equal(completion.day, day)
    await chore.refresh()
    assert.equal(chore.nextDue, addDays(day, 3))
  })

  test('refuses an unknown person, with a message', async ({ client, assert }) => {
    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: today(),
    })
    const response = await client
      .post(`/chores/${chore.id}/complete`)
      .withSession(memberSession())
      .withCsrfToken()
      .header('referer', `/chores/${chore.id}`)
      .form({ personId: 'person-99' })
      .redirects(0)
    response.assertStatus(302)
    response.assertFlashMessage(
      'error',
      'Unknown person id "person-99". Use an id from the household\'s people (the hub\'s list_people).'
    )
    assert.lengthOf(await Completion.all(), 0)
  })

  test('skips a chore', async ({ client, assert }) => {
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 2, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    await client
      .post(`/chores/${chore.id}/skip`)
      .withSession(memberSession())
      .withCsrfToken()
      .redirects(0)
    await chore.refresh()
    assert.equal(chore.nextDue, addDays(day, 2))
    assert.lengthOf(await Completion.all(), 0)
  })

  test('adds a chore from the form, with its schedule', async ({ client, assert }) => {
    const response = await client
      .post('/chores')
      .withSession(memberSession({ personId: 'person-1' }))
      .withCsrfToken()
      .form({
        title: 'Take out the bins',
        assignee: 'person-2',
        scheduleKind: 'weekly',
        weekdays: ['thu', 'mon'],
        nextDue: '',
        notes: '',
      })
      .redirects(0)
    const chore = await Chore.findByOrFail('title', 'Take out the bins')
    response.assertHeader('location', `/chores/${chore.id}`)
    assert.deepEqual(chore.schedule, { kind: 'weekly', weekdays: ['mon', 'thu'] })
    assert.equal(chore.assignee, 'person-2')
    assert.equal(chore.createdBy, 'person-1')
    assert.isNull(chore.notes)
  })

  test("refuses a schedule missing its kind's fields", async ({ client, assert }) => {
    const response = await client
      .post('/chores')
      .withSession(memberSession())
      .withCsrfToken()
      .header('referer', '/chores/new')
      .form({ title: 'Dust', scheduleKind: 'weekly' })
      .redirects(0)
    response.assertStatus(302)
    assert.property(response.flashMessages().inputErrorsBag, 'weekdays')
    assert.lengthOf(await Chore.all(), 0)
  })

  test('edits a chore: a moved due day sticks', async ({ client, assert }) => {
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    await client
      .put(`/chores/${chore.id}`)
      .withSession(memberSession())
      .withCsrfToken()
      .form({
        title: 'Water the garden',
        scheduleKind: 'monthly',
        dayOfMonth: 31,
        nextDue: addDays(day, 2),
      })
      .redirects(0)
    await chore.refresh()
    assert.equal(chore.title, 'Water the garden')
    assert.deepEqual(chore.schedule, { kind: 'monthly', dayOfMonth: 31 })
    assert.equal(chore.nextDue, addDays(day, 2))
  })

  test('shows a chore with its history, and archives it', async ({ client, assert }) => {
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    await Completion.create({ choreId: chore.id, personId: 'person-2', day, note: 'Quick' })

    const shown = await client.get(`/chores/${chore.id}`).withSession(memberSession()).withInertia()
    shown.assertStatus(200)
    const props = shown.inertiaProps as any
    assert.equal(props.chore.history[0].by.name, 'Ana')
    assert.equal(props.chore.history[0].note, 'Quick')

    await client
      .post(`/chores/${chore.id}/archive`)
      .withSession(memberSession())
      .withCsrfToken()
      .form({ archived: 'true' })
      .redirects(0)
    await chore.refresh()
    assert.isNotNull(chore.archivedAt)

    const index = await client.get('/chores').withSession(memberSession()).withInertia()
    const indexProps = index.inertiaProps as any
    assert.deepEqual(indexProps.groups, [])
    assert.equal(indexProps.archived[0].id, chore.id)
  })
})

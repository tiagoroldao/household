import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Chore from '#models/chore'
import Completion from '#models/completion'
import { today } from '#services/chores'
import { addDays } from '#shared/days'
import { firstDue } from '#shared/schedules'
import type { Schedule } from '#shared/schedules'

/**
 * Chores through MCP. Days are relative to the server's today, so the
 * outcome doesn't depend on the day the tests run.
 */

function makeChore(values: {
  title?: string
  schedule: Schedule
  nextDue: string | null
  assignee?: string | null
}) {
  return Chore.create({
    title: values.title ?? 'Water the plants',
    assignee: values.assignee ?? null,
    schedule: values.schedule,
    nextDue: values.nextDue,
    archivedAt: null,
  })
}

test.group('Chores over MCP', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('creates a chore due from its schedule, with people named', async ({ client, assert }) => {
    const token = await accessToken()
    const schedule: Schedule = { kind: 'weekly', weekdays: ['thu', 'mon'] }
    const created = await callTool(client, token, 'create_chore', {
      title: 'Take out the bins',
      assignee: 'person-2',
      schedule,
    })
    assert.isFalse(created.isError, created.text)
    assert.containSubset(created.data, {
      title: 'Take out the bins',
      assignee: { id: 'person-2', name: 'Ana' },
      schedule: { kind: 'weekly', weekdays: ['mon', 'thu'] },
      scheduleText: 'Mon and Thu',
      nextDue: firstDue(schedule, today()),
      archived: false,
      lastDone: null,
    })
    assert.equal(created.data.uri, `hh://chores/chore/${created.data.id}`)
  })

  test('refuses unknown person ids and stores nothing', async ({ client, assert }) => {
    const token = await accessToken()
    const created = await callTool(client, token, 'create_chore', {
      title: 'Feed the cat',
      assignee: 'person-99',
      schedule: { kind: 'every', count: 1, unit: 'days', fromLastDone: true },
    })
    assert.isTrue(created.isError)
    assert.include(created.text, 'Unknown person id "person-99"')
    assert.lengthOf(await Chore.all(), 0)

    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: today(),
    })
    const completed = await callTool(client, token, 'complete_chore', {
      id: chore.id,
      personId: 'person-99',
    })
    assert.isTrue(completed.isError)
    assert.lengthOf(await Completion.all(), 0)
    await chore.refresh()
    assert.equal(chore.nextDue, today())
  })

  test('completing records who did it and moves the next due day', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 3, unit: 'days', fromLastDone: true },
      nextDue: addDays(day, -2),
    })

    const done = await callTool(client, token, 'complete_chore', {
      id: chore.id,
      personId: 'person-2',
      note: 'All of them',
    })
    assert.isFalse(done.isError, done.text)
    assert.containSubset(done.data.completion, {
      by: { id: 'person-2', name: 'Ana' },
      day,
      note: 'All of them',
      recordedBy: { id: 'person-1', name: 'Test Member' },
      chore: { id: chore.id, uri: `hh://chores/chore/${chore.id}` },
    })
    assert.equal(done.data.chore.nextDue, addDays(day, 3))
    assert.equal(done.data.chore.status, 'upcoming')

    const fetched = await callTool(client, token, 'get_chore', { id: chore.id })
    assert.deepEqual(fetched.data.lastDone, { day, by: { id: 'person-2', name: 'Ana' } })
    assert.lengthOf(fetched.data.history, 1)
  })

  test('who did it defaults to the member, and the day to today', async ({ client, assert }) => {
    const token = await accessToken({ person: 'person-1' })
    const chore = await makeChore({
      schedule: { kind: 'every', count: 2, unit: 'days', fromLastDone: true },
      nextDue: today(),
    })
    const done = await callTool(client, token, 'complete_chore', { id: chore.id })
    assert.containSubset(done.data.completion, {
      by: { id: 'person-1' },
      day: today(),
      recordedBy: null,
    })
  })

  test('an older completion keeps the due day; a future one is refused', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 7, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    await callTool(client, token, 'complete_chore', { id: chore.id, personId: 'person-1' })
    const older = await callTool(client, token, 'complete_chore', {
      id: chore.id,
      personId: 'person-2',
      day: addDays(day, -3),
    })
    assert.equal(older.data.chore.nextDue, addDays(day, 7))

    const future = await callTool(client, token, 'complete_chore', {
      id: chore.id,
      day: addDays(day, 1),
    })
    assert.isTrue(future.isError)
    assert.lengthOf(await Completion.query().where('chore_id', chore.id), 2)
  })

  test('a once chore becomes done, and is not done twice', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      title: 'Fix the shelf',
      schedule: { kind: 'once', day },
      nextDue: day,
    })
    const done = await callTool(client, token, 'complete_chore', { id: chore.id })
    assert.isNull(done.data.chore.nextDue)
    assert.equal(done.data.chore.status, 'done')

    const again = await callTool(client, token, 'complete_chore', { id: chore.id })
    assert.isTrue(again.isError)
    assert.include(again.text, 'already done')

    const listed = await callTool(client, token, 'list_chores', { due: 'within' })
    assert.deepEqual(listed.data.chores, [])
  })

  test('skipping moves the due day without a completion', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 4, unit: 'days', fromLastDone: true },
      nextDue: addDays(day, 1),
    })
    const skipped = await callTool(client, token, 'skip_chore', { id: chore.id })
    assert.equal(skipped.data.skipped, addDays(day, 1))
    // Counted from when it was last done: "not needed yet" restarts the period from today
    assert.equal(skipped.data.chore.nextDue, addDays(day, 4))
    assert.lengthOf(await Completion.all(), 0)

    const once = await makeChore({ schedule: { kind: 'once', day }, nextDue: day })
    const refused = await callTool(client, token, 'skip_chore', { id: once.id })
    assert.isTrue(refused.isError)
    await once.refresh()
    assert.equal(once.nextDue, day)
  })

  test('lists chores by due day and assignee', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const every = { kind: 'every', count: 7, unit: 'days', fromLastDone: true } as const
    await makeChore({ title: 'Overdue', schedule: every, nextDue: addDays(day, -1) })
    await makeChore({ title: 'Today', schedule: every, nextDue: day, assignee: 'person-2' })
    await makeChore({ title: 'Soon', schedule: every, nextDue: addDays(day, 5) })
    await makeChore({ title: 'Later', schedule: every, nextDue: addDays(day, 20) })
    const archived = await makeChore({ title: 'Old', schedule: every, nextDue: day })
    archived.archivedAt = archived.createdAt
    await archived.save()

    const titles = async (args: object) => {
      const listed = await callTool(client, token, 'list_chores', args)
      return listed.data.chores.map((c: { title: string }) => c.title)
    }
    assert.deepEqual(await titles({ due: 'overdue' }), ['Overdue'])
    assert.deepEqual(await titles({ due: 'today' }), ['Today'])
    assert.deepEqual(await titles({}), ['Overdue', 'Today', 'Soon'])
    assert.deepEqual(await titles({ due: 'within', withinDays: 30 }), [
      'Overdue',
      'Today',
      'Soon',
      'Later',
    ])
    assert.deepEqual(await titles({ due: 'all', assignee: 'person-2' }), ['Today'])
    assert.deepEqual(await titles({ due: 'all', assignee: 'anyone' }), ['Overdue', 'Soon', 'Later'])
    assert.include(await titles({ due: 'all', includeArchived: true }), 'Old')
  })

  test('counts completions by person over a period', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 1, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    for (const [personId, ago] of [
      ['person-2', 0],
      ['person-2', 1],
      ['person-1', 2],
      ['person-1', 40],
    ] as const) {
      await Completion.create({ choreId: chore.id, personId, day: addDays(day, -ago) })
    }
    const history = await callTool(client, token, 'chore_history', {})
    assert.deepEqual(history.data.byPerson, [
      { person: { id: 'person-2', name: 'Ana' }, count: 2 },
      { person: { id: 'person-1', name: 'Test Member' }, count: 1 },
    ])
    const ana = await callTool(client, token, 'chore_history', {
      personId: 'person-2',
      from: addDays(day, -1),
      to: addDays(day, -1),
    })
    assert.lengthOf(ana.data.completions, 1)
    assert.equal(ana.data.completions[0].chore.title, 'Water the plants')
  })

  test('updates, archives and deletes', async ({ client, assert }) => {
    const token = await accessToken()
    const day = today()
    const chore = await makeChore({
      schedule: { kind: 'every', count: 7, unit: 'days', fromLastDone: true },
      nextDue: day,
    })
    await Completion.create({ choreId: chore.id, personId: 'person-1', day: addDays(day, -1) })

    const updated = await callTool(client, token, 'update_chore', {
      id: chore.id,
      schedule: { kind: 'every', count: 2, unit: 'days', fromLastDone: true },
      assignee: 'person-2',
    })
    // Every N days counts from the last completion
    assert.equal(updated.data.nextDue, addDays(day, 1))
    assert.equal(updated.data.assignee.id, 'person-2')
    assert.equal(updated.data.title, 'Water the plants')

    const archived = await callTool(client, token, 'archive_chore', { id: chore.id })
    assert.isTrue(archived.data.archived)
    const refused = await callTool(client, token, 'complete_chore', { id: chore.id })
    assert.isTrue(refused.isError)

    const deleted = await callTool(client, token, 'delete_chore', { id: chore.id })
    assert.deepEqual(deleted.data, { deleted: chore.id })
    assert.lengthOf(await Completion.all(), 0)
  })
})

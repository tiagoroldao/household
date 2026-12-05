import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, memberSession } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Chore from '#models/chore'
import Completion from '#models/completion'
import { today } from '#services/chores'
import { addDays, addMonths } from '#shared/days'
import { describeDue } from '#shared/schedules'
import ConvertIntervals from '#database/migrations/1765000000002_convert_interval_schedules'

/**
 * "Every N" chores, on a regular rhythm or counted from when they were
 * last done, and the migration of the old "interval" ones. Days are
 * relative to the server's today.
 */
test.group('Every N: regular or counted from when last done', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a regular rhythm starts on the day given and stays on it when done late', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const day = today()
    const start = addDays(day, -3)
    const created = await callTool(client, token, 'create_chore', {
      title: 'Clean the fridge',
      schedule: { kind: 'every', count: 10, unit: 'days', fromLastDone: false },
      nextDue: start,
    })
    assert.isFalse(created.isError, created.text)
    assert.deepEqual(created.data.schedule, {
      kind: 'every',
      count: 10,
      unit: 'days',
      fromLastDone: false,
      anchor: start,
    })
    assert.equal(created.data.status, 'overdue')
    assert.isNull(created.data.window)

    // Done 3 days late: the next is 10 days after the due day, not after today
    const done = await callTool(client, token, 'complete_chore', { id: created.data.id })
    assert.equal(done.data.chore.nextDue, addDays(start, 10))

    // Editing the title through update_chore keeps the rhythm
    const renamed = await callTool(client, token, 'update_chore', {
      id: created.data.id,
      title: 'Clean out the fridge',
      schedule: { kind: 'every', count: 10, unit: 'days', fromLastDone: false },
    })
    assert.equal(renamed.data.schedule.anchor, start)
    assert.equal(renamed.data.nextDue, addDays(start, 10))
  })

  test('a regular rhythm without a first day starts today', async ({ client, assert }) => {
    const token = await accessToken()
    const created = await callTool(client, token, 'create_chore', {
      title: 'Change the sheets',
      schedule: { kind: 'every', count: 2, unit: 'weeks', fromLastDone: false },
    })
    assert.equal(created.data.nextDue, today())
    assert.equal(created.data.schedule.anchor, today())
    assert.equal(created.data.scheduleText, 'every 2 weeks')
  })

  test('counted from when last done: due one period after lastDone, with its window', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const day = today()
    const created = await callTool(client, token, 'create_chore', {
      title: 'Descale the kettle',
      schedule: { kind: 'every', count: 2, unit: 'weeks', fromLastDone: true },
      lastDone: addDays(day, -9),
    })
    assert.isFalse(created.isError, created.text)
    assert.equal(created.data.nextDue, addDays(day, 5))
    assert.equal(created.data.scheduleText, 'every 2 weeks after it was last done')
    assert.deepEqual(created.data.window, {
      start: addDays(day, -9),
      due: addDays(day, 5),
      elapsed: 9,
      length: 14,
    })
    // The day given is kept, though nobody is known to have done it
    assert.equal(created.data.windowText, 'done 9 days ago · 5 days left')
    assert.deepEqual(created.data.lastDone, { day: addDays(day, -9), by: null })

    const fresh = await callTool(client, token, 'create_chore', {
      title: 'Clean the filter',
      schedule: { kind: 'every', count: 1, unit: 'months', fromLastDone: true },
    })
    assert.equal(fresh.data.nextDue, day)

    const future = await callTool(client, token, 'create_chore', {
      title: 'Nope',
      schedule: { kind: 'every', count: 1, unit: 'months', fromLastDone: true },
      lastDone: addDays(day, 1),
    })
    assert.isTrue(future.isError)
  })

  test('counted from when last done: completing restarts from the day done', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const day = today()
    const chore = await Chore.create({
      title: 'Descale the kettle',
      schedule: { kind: 'every', count: 2, unit: 'weeks', fromLastDone: true },
      nextDue: addDays(day, 4),
      archivedAt: null,
    })
    const done = await callTool(client, token, 'complete_chore', {
      id: chore.id,
      day: addDays(day, -1),
    })
    assert.equal(done.data.chore.nextDue, addDays(day, 13))
    assert.equal(done.data.chore.windowText, 'done yesterday · 13 days left')
  })

  test('"not needed yet" restarts the period from today, without a completion', async ({
    client,
    assert,
  }) => {
    const day = today()
    const chore = await Chore.create({
      title: 'Check the tyres',
      schedule: { kind: 'every', count: 3, unit: 'weeks', fromLastDone: true },
      nextDue: addDays(day, -2),
      archivedAt: null,
    })
    const response = await client
      .post(`/chores/${chore.id}/skip`)
      .withSession(memberSession())
      .withCsrfToken()
      .redirects(0)
    response.assertFlashMessage(
      'success',
      `Not needed yet; next ${describeDue(addDays(day, 21), day)}`
    )
    await chore.refresh()
    assert.equal(chore.nextDue, addDays(day, 21))
    assert.lengthOf(await Completion.all(), 0)
  })

  test('the form saves a schedule counted from when it was last done', async ({
    client,
    assert,
  }) => {
    const day = today()
    await client
      .post('/chores')
      .withSession(memberSession())
      .withCsrfToken()
      .form({
        title: 'Descale the kettle',
        scheduleKind: 'every',
        everyCount: '2',
        everyUnit: 'months',
        fromLastDone: 'true',
        lastDone: addDays(day, -3),
        notice: 'due',
        nextDue: '',
      })
      .redirects(0)
    const chore = await Chore.findByOrFail('title', 'Descale the kettle')
    assert.deepEqual(chore.schedule, {
      kind: 'every',
      count: 2,
      unit: 'months',
      fromLastDone: true,
    })
    assert.equal(chore.nextDue, addMonths(addDays(day, -3), 2))

    // Unchecked: a regular rhythm, anchored on today
    await client
      .post('/chores')
      .withSession(memberSession())
      .withCsrfToken()
      .form({ title: 'Sheets', scheduleKind: 'every', everyCount: '1', everyUnit: 'weeks' })
      .redirects(0)
    const sheets = await Chore.findByOrFail('title', 'Sheets')
    assert.deepEqual(sheets.schedule, {
      kind: 'every',
      count: 1,
      unit: 'weeks',
      fromLastDone: false,
      anchor: day,
    })
    assert.equal(sheets.nextDue, day)
  })

  test('refuses a count over its unit maximum', async ({ client, assert }) => {
    const token = await accessToken()
    const refused = await callTool(client, token, 'create_chore', {
      title: 'Nope',
      schedule: { kind: 'every', count: 30, unit: 'months', fromLastDone: true },
    })
    assert.isTrue(refused.isError)
    assert.lengthOf(await Chore.all(), 0)
  })

  test('Today lists the chores needing attention, however far ahead', async ({
    client,
    assert,
  }) => {
    const day = today()
    const make = (title: string, nextDue: string, noticeDays: number) =>
      Chore.create({
        title,
        schedule: { kind: 'weekly', weekdays: ['mon'] },
        nextDue,
        noticeDays,
        archivedAt: null,
      })
    await make('Soon, far', addDays(day, 10), 14)
    await make('Soon, near', addDays(day, 2), 3)
    await make('Upcoming', addDays(day, 3), 0)
    await make('Later', addDays(day, 10), 0)

    const response = await client.get('/').withSession(memberSession()).withInertia()
    const { board } = response.inertiaProps as any
    const titles = (chores: { title: string }[]) => chores.map((c) => c.title)
    assert.deepEqual(titles(board.soon), ['Soon, near', 'Soon, far'])
    assert.deepEqual(titles(board.upcoming), ['Upcoming'])
  })
})

test.group('Migration: interval schedules', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('turns an interval chore into every N days counted from last done', async ({ assert }) => {
    const [id] = await db.table('chores').insert({
      title: 'Water the plants',
      schedule: JSON.stringify({ kind: 'interval', days: 3 }),
      next_due: '2037-03-05',
      created_at: '2037-03-01 10:00:00',
    })
    await db.table('chores').insert({
      title: 'Bins',
      schedule: JSON.stringify({ kind: 'weekly', weekdays: ['mon'] }),
      next_due: '2037-03-09',
      created_at: '2037-03-01 10:00:00',
    })
    await db.table('completions').insert({
      chore_id: id,
      person_id: 'person-1',
      day: '2037-03-02',
      created_at: '2037-03-02 10:00:00',
    })

    const migration = new ConvertIntervals(db.connection(), 'convert_interval_schedules')
    await migration.execUp()

    const chore = await Chore.findOrFail(id)
    assert.deepEqual(chore.schedule, { kind: 'every', count: 3, unit: 'days', fromLastDone: true })
    assert.equal(chore.nextDue, '2037-03-05')
    assert.equal(chore.noticeDays, 0)
    assert.equal(chore.categoryId, null)
    const bins = await Chore.findByOrFail('title', 'Bins')
    assert.deepEqual(bins.schedule, { kind: 'weekly', weekdays: ['mon'] })
    assert.lengthOf(await Completion.query().where('chore_id', id), 1)
  })
})

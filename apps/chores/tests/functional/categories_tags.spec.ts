import { test } from '@japa/runner'
import db from '@adonisjs/lucid/services/db'
import testUtils from '@adonisjs/core/services/test_utils'
import { accessToken, memberSession } from '@household/kit/testing'
import { callTool } from '#tests/helpers/mcp'
import Category from '#models/category'
import Chore from '#models/chore'
import { today } from '#services/chores'
import { addDays } from '#shared/days'
import type { Schedule } from '#shared/schedules'

/**
 * Categories and tags, over MCP and through the pages. Days are relative
 * to the server's today.
 */

const WEEKLY: Schedule = { kind: 'weekly', weekdays: ['mon'] }

async function makeChore(values: {
  title: string
  categoryId?: number | null
  tags?: string[]
  schedule?: Schedule
  nextDue?: string
}) {
  const chore = await Chore.create({
    title: values.title,
    assignee: null,
    categoryId: values.categoryId ?? null,
    schedule: values.schedule ?? WEEKLY,
    nextDue: values.nextDue ?? today(),
    archivedAt: null,
  })
  for (const tag of values.tags ?? []) {
    await db.table('chore_tags').insert({ chore_id: chore.id, tag })
  }
  return chore
}

test.group('Categories over MCP', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('creates, lists and renames categories', async ({ client, assert }) => {
    const token = await accessToken()
    const garden = await callTool(client, token, 'create_category', { name: '  Garden ' })
    assert.isFalse(garden.isError, garden.text)
    assert.containSubset(garden.data, { name: 'Garden', choreCount: 0 })
    await callTool(client, token, 'create_category', { name: 'Kitchen' })
    await makeChore({ title: 'Mow', categoryId: garden.data.id })

    const listed = await callTool(client, token, 'list_categories')
    assert.deepEqual(
      listed.data.map((c: { name: string; choreCount: number }) => [c.name, c.choreCount]),
      [
        ['Garden', 1],
        ['Kitchen', 0],
      ]
    )

    const renamed = await callTool(client, token, 'rename_category', {
      id: garden.data.id,
      name: 'Outside',
    })
    assert.containSubset(renamed.data, { name: 'Outside', choreCount: 1 })
  })

  test('refuses a name already taken, whatever its case', async ({ client, assert }) => {
    const token = await accessToken()
    await callTool(client, token, 'create_category', { name: 'Garden' })
    const kitchen = await callTool(client, token, 'create_category', { name: 'Kitchen' })

    const again = await callTool(client, token, 'create_category', { name: 'GARDEN' })
    assert.isTrue(again.isError)
    assert.include(again.text, 'There is already a category "Garden"')

    const renamed = await callTool(client, token, 'rename_category', {
      id: kitchen.data.id,
      name: 'garden',
    })
    assert.isTrue(renamed.isError)
    const names = await Category.query().orderBy('name')
    assert.deepEqual(
      names.map((c) => c.name),
      ['Garden', 'Kitchen']
    )
  })

  test('deleting a category leaves its chores, uncategorised', async ({ client, assert }) => {
    const token = await accessToken()
    const garden = await Category.create({ name: 'Garden' })
    const mow = await makeChore({ title: 'Mow', categoryId: garden.id })
    await makeChore({ title: 'Weed', categoryId: garden.id })

    const deleted = await callTool(client, token, 'delete_category', { id: garden.id })
    assert.isFalse(deleted.isError, deleted.text)
    assert.deepEqual(deleted.data, { deleted: { id: garden.id, name: 'Garden' }, uncategorised: 2 })
    await mow.refresh()
    assert.isNull(mow.categoryId)
    assert.lengthOf(await Chore.all(), 2)
    assert.lengthOf(await Category.all(), 0)
  })

  test('a chore takes a category by name; an unknown one is refused with the list', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    await Category.create({ name: 'Garden' })
    await Category.create({ name: 'Kitchen' })

    const refused = await callTool(client, token, 'create_chore', {
      title: 'Clean the oven',
      category: 'Cooking',
      schedule: WEEKLY,
    })
    assert.isTrue(refused.isError)
    assert.include(
      refused.text,
      'No category "Cooking". The categories are "Garden", "Kitchen". Use one of them, or ask the user before creating it (create_category).'
    )
    assert.lengthOf(await Chore.all(), 0)

    const created = await callTool(client, token, 'create_chore', {
      title: 'Clean the oven',
      category: 'kitchen',
      schedule: WEEKLY,
    })
    assert.equal(created.data.category.name, 'Kitchen')

    const cleared = await callTool(client, token, 'update_chore', {
      id: created.data.id,
      category: null,
    })
    assert.isNull(cleared.data.category)
  })

  test('says when there are no categories yet', async ({ client, assert }) => {
    const token = await accessToken()
    const refused = await callTool(client, token, 'create_chore', {
      title: 'Mow',
      category: 'Garden',
      schedule: WEEKLY,
    })
    assert.include(refused.text, 'There are no categories yet.')
  })

  test('read-only clients see list_categories, not the others', async ({ client, assert }) => {
    const token = await accessToken({ scopes: ['chores:read'] })
    const listed = await callTool(client, token, 'list_categories')
    assert.isFalse(listed.isError)
    const refused = await callTool(client, token, 'create_category', { name: 'Garden' })
    assert.isTrue(refused.isError)
    assert.lengthOf(await Category.all(), 0)
  })
})

test.group('Tags and filters over MCP', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('stores tags normalised, and replaces them on update', async ({ client, assert }) => {
    const token = await accessToken()
    const created = await callTool(client, token, 'create_chore', {
      title: 'Mow',
      schedule: WEEKLY,
      tags: ['  Outside ', 'outside', 'Front   Yard'],
    })
    assert.isFalse(created.isError, created.text)
    assert.deepEqual(created.data.tags, ['front yard', 'outside'])

    const updated = await callTool(client, token, 'update_chore', {
      id: created.data.id,
      tags: ['Garden'],
    })
    assert.deepEqual(updated.data.tags, ['garden'])
    const rows = await db.from('chore_tags').where('chore_id', created.data.id)
    assert.deepEqual(
      rows.map((r) => r.tag),
      ['garden']
    )
  })

  test('refuses a tag too long, changing nothing', async ({ client, assert }) => {
    const token = await accessToken()
    const chore = await makeChore({ title: 'Mow', tags: ['outside'] })
    const refused = await callTool(client, token, 'update_chore', {
      id: chore.id,
      title: 'Mow the lawn',
      tags: ['x'.repeat(41)],
    })
    assert.isTrue(refused.isError)
    await chore.refresh()
    assert.equal(chore.title, 'Mow')
  })

  test('lists chores by category and by tag, with the tags in use', async ({ client, assert }) => {
    const token = await accessToken()
    const garden = await Category.create({ name: 'Garden' })
    await makeChore({ title: 'Mow', categoryId: garden.id, tags: ['outside'] })
    await makeChore({ title: 'Wash the car', tags: ['outside', 'weekend'] })
    await makeChore({ title: 'Dust' })

    const titles = async (args: object) => {
      const listed = await callTool(client, token, 'list_chores', { due: 'all', ...args })
      assert.isFalse(listed.isError, listed.text)
      return listed.data.chores.map((c: { title: string }) => c.title).sort()
    }
    assert.deepEqual(await titles({ category: 'garden' }), ['Mow'])
    assert.deepEqual(await titles({ category: 'none' }), ['Dust', 'Wash the car'])
    assert.deepEqual(await titles({ tag: 'Outside' }), ['Mow', 'Wash the car'])
    assert.deepEqual(await titles({ tag: 'outside', category: 'none' }), ['Wash the car'])
    const listed = await callTool(client, token, 'list_chores', {})
    assert.deepEqual(listed.data.tags, ['outside', 'weekend'])

    const unknown = await callTool(client, token, 'list_chores', { category: 'Attic' })
    assert.isTrue(unknown.isError)
    assert.include(unknown.text, 'The categories are "Garden"')
  })

  test('a chore needs attention within its days of notice, whatever its schedule', async ({
    client,
    assert,
  }) => {
    const token = await accessToken()
    const day = today()
    const inTwo = addDays(day, 2)
    const schedules: Schedule[] = [
      { kind: 'once', day: inTwo },
      { kind: 'every', count: 10, unit: 'days', fromLastDone: true },
      { kind: 'every', count: 2, unit: 'weeks', fromLastDone: false },
      { kind: 'weekly', weekdays: ['mon'] },
      { kind: 'monthly', dayOfMonth: 1 },
    ]
    for (const [i, schedule] of schedules.entries()) {
      for (const noticeDays of [0, 3]) {
        const created = await callTool(client, token, 'create_chore', {
          title: `${schedule.kind} ${i} notice ${noticeDays}`,
          schedule,
          noticeDays,
          nextDue: schedule.kind === 'once' ? undefined : inTwo,
        })
        assert.isFalse(created.isError, created.text)
        assert.equal(created.data.nextDue, inTwo)
        assert.equal(created.data.noticeDays, noticeDays)
        assert.equal(created.data.status, noticeDays ? 'soon' : 'upcoming', created.data.title)
      }
    }
    const soon = await callTool(client, token, 'list_chores', { due: 'soon' })
    assert.lengthOf(soon.data.chores, schedules.length)
    assert.isTrue(soon.data.chores.every((c: { noticeDays: number }) => c.noticeDays === 3))
  })
})

test.group('Categories and tags in the pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('adds, renames and deletes categories', async ({ client, assert }) => {
    const session = memberSession()
    await client
      .post('/categories')
      .withSession(session)
      .withCsrfToken()
      .form({ name: 'Garden' })
      .redirects(0)
    const garden = await Category.findByOrFail('name', 'Garden')
    await makeChore({ title: 'Mow', categoryId: garden.id })

    const page = await client.get('/categories').withSession(session).withInertia()
    page.assertStatus(200)
    assert.containSubset((page.inertiaProps as any).categories, [{ name: 'Garden', choreCount: 1 }])

    const taken = await client
      .post('/categories')
      .withSession(session)
      .withCsrfToken()
      .header('referer', '/categories')
      .form({ name: 'garden' })
      .redirects(0)
    taken.assertFlashMessage('error', 'There is already a category "Garden".')

    await client
      .put(`/categories/${garden.id}`)
      .withSession(session)
      .withCsrfToken()
      .form({ name: 'Outside' })
      .redirects(0)
    await garden.refresh()
    assert.equal(garden.name, 'Outside')

    const deleted = await client
      .delete(`/categories/${garden.id}`)
      .withSession(session)
      .withCsrfToken()
      .redirects(0)
    deleted.assertFlashMessage('success', 'Deleted Outside; 1 chore is now uncategorised')
    const mow = await Chore.findByOrFail('title', 'Mow')
    assert.isNull(mow.categoryId)
  })

  test('the chores list filters by category and tag from the query string', async ({
    client,
    assert,
  }) => {
    const garden = await Category.create({ name: 'Garden' })
    await makeChore({ title: 'Mow', categoryId: garden.id, tags: ['outside'] })
    await makeChore({ title: 'Wash the car', tags: ['outside'] })
    await makeChore({ title: 'Dust' })

    const listed = async (qs: Record<string, string>) => {
      const response = await client.get('/chores').qs(qs).withSession(memberSession()).withInertia()
      response.assertStatus(200)
      const props = response.inertiaProps as any
      return {
        titles: props.groups.flatMap((g: any) => g.chores.map((c: any) => c.title)).sort(),
        filter: props.filter,
      }
    }
    const titles = async (qs: Record<string, string>) => {
      const { titles: found } = await listed(qs)
      return found
    }
    assert.deepEqual(await listed({ category: String(garden.id) }), {
      titles: ['Mow'],
      filter: { category: garden.id, tag: null },
    })
    assert.deepEqual(await titles({ category: 'none' }), ['Dust', 'Wash the car'])
    assert.deepEqual(await titles({ tag: 'Outside' }), ['Mow', 'Wash the car'])
    assert.deepEqual(await titles({}), ['Dust', 'Mow', 'Wash the car'])
  })

  test('the form takes a category, tags and days of notice', async ({ client, assert }) => {
    const garden = await Category.create({ name: 'Garden' })
    await client
      .post('/chores')
      .withSession(memberSession({ personId: 'person-1' }))
      .withCsrfToken()
      .form({
        title: 'Mow',
        categoryId: String(garden.id),
        tags: 'Outside,  front   yard , outside',
        scheduleKind: 'weekly',
        weekdays: ['sat', 'sun'],
        notice: 'before',
        noticeDays: '2',
        nextDue: '',
      })
      .redirects(0)
    const chore = await Chore.findByOrFail('title', 'Mow')
    assert.equal(chore.categoryId, garden.id)
    assert.equal(chore.noticeDays, 2)
    const tags = await db.from('chore_tags').where('chore_id', chore.id).orderBy('tag')
    assert.deepEqual(
      tags.map((t) => t.tag),
      ['front yard', 'outside']
    )

    // "On the due day" sets the notice back to 0; an emptied category clears it
    await client
      .put(`/chores/${chore.id}`)
      .withSession(memberSession())
      .withCsrfToken()
      .form({
        title: 'Mow',
        categoryId: '',
        tags: '',
        scheduleKind: 'weekly',
        weekdays: ['sat', 'sun'],
        notice: 'due',
        nextDue: chore.nextDue!,
      })
      .redirects(0)
    await chore.refresh()
    assert.equal(chore.noticeDays, 0)
    assert.isNull(chore.categoryId)
    assert.lengthOf(await db.from('chore_tags').where('chore_id', chore.id), 0)
  })

  test('refuses too many tags in the form, under the field', async ({ client, assert }) => {
    const response = await client
      .post('/chores')
      .withSession(memberSession())
      .withCsrfToken()
      .header('referer', '/chores/new')
      .form({
        title: 'Mow',
        tags: Array.from({ length: 11 }, (_, i) => `t${i}`).join(','),
        scheduleKind: 'weekly',
        weekdays: ['sat', 'sun'],
      })
      .redirects(0)
    response.assertStatus(302)
    assert.property(response.flashMessages().inputErrorsBag, 'tags')
    assert.lengthOf(await Chore.all(), 0)
  })
})

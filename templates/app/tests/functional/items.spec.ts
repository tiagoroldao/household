import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { memberSession } from '@household/kit/testing'
import Item from '#models/item'

test.group('Items pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('sends visitors to sign in through the hub', async ({ client }) => {
    const response = await client.get('/').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/auth/login?next=%2F')
  })

  test('lists items for a member', async ({ client, assert }) => {
    await Item.create({ title: 'Milk' })
    const response = await client.get('/').withSession(memberSession()).withInertia()
    response.assertStatus(200)
    assert.equal(response.inertiaProps.items[0].title, 'Milk')
  })

  test('adds an item, with who added it', async ({ client, assert }) => {
    await client
      .post('/items')
      .withSession(memberSession({ personId: 'person-7' }))
      .withCsrfToken()
      .form({ title: 'Eggs' })
    const item = await Item.findByOrFail('title', 'Eggs')
    assert.equal(item.createdBy, 'person-7')
  })
})

import { test } from '@japa/runner'
import { memberSession } from '@household/kit/testing'
import testUtils from '@adonisjs/core/services/test_utils'
import ListItem from '#models/list_item'
import { createProduct } from '#services/catalogue'
import { createShoppingList, getShoppingList } from '#services/shopping_lists'

test.group('Shopping lists', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('an item is linked to a product when the match is obvious', async ({ client, assert }) => {
    const milk = await createProduct({ name: 'Whole milk', aliases: ['LATTE INTERO'] })
    await createProduct({ name: 'Dark chocolate' })
    const list = await createShoppingList('Weekly')

    await client
      .post(`/lists/${list.id}/items`)
      .withSession(memberSession())
      .withCsrfToken()
      .json({ text: 'whole milk', quantity: 2 })
    await client
      .post(`/lists/${list.id}/items`)
      .withSession(memberSession())
      .withCsrfToken()
      .json({ text: 'parmesan' })

    const items = await ListItem.query().orderBy('id')
    assert.deepEqual(
      items.map((i) => [i.text, i.productId, i.quantity]),
      [
        ['whole milk', milk.id, 2],
        ['parmesan', null, null],
      ]
    )
  })

  test('ticking items, then clearing the ticked ones', async ({ client, assert }) => {
    const list = await createShoppingList('Weekly', ['Eggs', 'Bread'])
    const [eggs] = list.items

    await client
      .patch(`/list-items/${eggs.id}`)
      .withSession(memberSession())
      .withCsrfToken()
      .json({ checked: true })
    await client
      .post(`/lists/${list.id}/clear-checked`)
      .withSession(memberSession())
      .withCsrfToken()

    const after = await getShoppingList(list.id)
    assert.deepEqual(
      after.items.map((i) => i.text),
      ['Bread']
    )
  })

  test('the store comparison loads only when asked for', async ({ client, assert }) => {
    const list = await createShoppingList('Weekly', ['Eggs'])

    const page = await client.get(`/lists/${list.id}`).withSession(memberSession()).withInertia()
    assert.notProperty(page.inertiaProps, 'comparison')

    const partial = await client
      .get(`/lists/${list.id}`)
      .withSession(memberSession())
      .withInertiaPartialReload('lists/show', ['comparison'])
    assert.deepEqual(partial.inertiaProps.comparison.itemsNotLinked, ['Eggs'])
  })

  test('archived lists are hidden unless asked for', async ({ client, assert }) => {
    const list = await createShoppingList('Old')
    await client
      .patch(`/lists/${list.id}`)
      .withSession(memberSession())
      .withCsrfToken()
      .json({ archived: true })

    const active = await client.get('/lists').withSession(memberSession()).withInertia()
    assert.lengthOf(active.inertiaProps.lists, 0)
    const all = await client.get('/lists?archived=1').withSession(memberSession()).withInertia()
    assert.lengthOf(all.inertiaProps.lists, 1)
  })
})

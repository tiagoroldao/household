import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import ListItem from '#models/list_item'
import { createProduct } from '#services/catalogue'
import { createShoppingList, getShoppingList } from '#services/shopping_lists'
import { createMember } from '#tests/helpers/fixtures'

test.group('Shopping lists', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('an item is linked to a product when the match is obvious', async ({ client, assert }) => {
    const user = await createMember()
    const milk = await createProduct({ name: 'Whole milk', aliases: ['LATTE INTERO'] })
    await createProduct({ name: 'Dark chocolate' })
    const list = await createShoppingList('Weekly')

    await client
      .post(`/lists/${list.id}/items`)
      .loginAs(user)
      .withCsrfToken()
      .json({ text: 'whole milk', quantity: 2 })
    await client
      .post(`/lists/${list.id}/items`)
      .loginAs(user)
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
    const user = await createMember()
    const list = await createShoppingList('Weekly', ['Eggs', 'Bread'])
    const [eggs] = list.items

    await client
      .patch(`/list-items/${eggs.id}`)
      .loginAs(user)
      .withCsrfToken()
      .json({ checked: true })
    await client.post(`/lists/${list.id}/clear-checked`).loginAs(user).withCsrfToken()

    const after = await getShoppingList(list.id)
    assert.deepEqual(
      after.items.map((i) => i.text),
      ['Bread']
    )
  })

  test('the store comparison loads only when asked for', async ({ client, assert }) => {
    const user = await createMember()
    const list = await createShoppingList('Weekly', ['Eggs'])

    const page = await client.get(`/lists/${list.id}`).loginAs(user).withInertia()
    assert.notProperty(page.inertiaProps, 'comparison')

    const partial = await client
      .get(`/lists/${list.id}`)
      .loginAs(user)
      .withInertiaPartialReload('lists/show', ['comparison'])
    assert.deepEqual(partial.inertiaProps.comparison.itemsNotLinkedToProducts, ['Eggs'])
  })

  test('archived lists are hidden unless asked for', async ({ client, assert }) => {
    const user = await createMember()
    const list = await createShoppingList('Old')
    await client.patch(`/lists/${list.id}`).loginAs(user).withCsrfToken().json({ archived: true })

    const active = await client.get('/lists').loginAs(user).withInertia()
    assert.lengthOf(active.inertiaProps.lists, 0)
    const all = await client.get('/lists?archived=1').loginAs(user).withInertia()
    assert.lengthOf(all.inertiaProps.lists, 1)
  })
})

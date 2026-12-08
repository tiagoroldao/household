import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Product from '#models/product'
import ListItem from '#models/list_item'
import { createProduct, updateProduct } from '#services/catalogue'
import { addListItem, createShoppingList } from '#services/shopping_lists'
import {
  createKind,
  getKind,
  listKindMerges,
  listKinds,
  mergeKinds,
  unmergeKind,
  updateKind,
} from '#services/kinds'
import { memberWithToken } from '#tests/helpers/fixtures'
import { callTool } from '#tests/helpers/mcp'

/** Two kinds for brioche, as two sessions made them, with a product and a list item each */
async function brioches() {
  const kept = await createKind({ name: 'Brioche', basis: 'pcs', notes: 'Plain ones' })
  const duplicate = await createKind({
    name: 'Brioches',
    basis: 'pcs',
    brandMatters: false,
    notes: 'Bakery counter',
  })
  const deco = await createProduct({ name: 'Brioche Deco', kindId: kept.id })
  const plain = await createProduct({ name: 'Brioche', kindId: duplicate.id })
  const list = await createShoppingList('Saturday')
  const item = await addListItem(list.id, { text: 'brioches', kindId: duplicate.id })
  return { kept, duplicate, deco, plain, item }
}

async function kindOf(productId: number) {
  const product = await Product.findOrFail(productId)
  return product.kindId
}

async function itemKindOf(itemId: number) {
  const item = await ListItem.findOrFail(itemId)
  return item.kindId
}

test.group('Kinds: merging', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test("moves the duplicate's products and list items, and deletes it", async ({ assert }) => {
    const { kept, duplicate, deco, plain, item } = await brioches()
    const merged = await mergeKinds(kept.id, duplicate.id)

    assert.equal(merged.productCount, 2)
    assert.equal(await kindOf(plain.id), kept.id)
    assert.equal(await kindOf(deco.id), kept.id)
    assert.equal(await itemKindOf(item.id), kept.id)
    const names = await listKinds()
    assert.deepEqual(
      names.map((k) => k.name),
      ['Brioche']
    )
    // The kept kind had no brand rule: it takes the duplicate's; notes are joined
    assert.include(merged, { brandMatters: false, notes: 'Plain ones\n\nBakery counter' })
    const [merge] = await listKindMerges(kept.id)
    assert.include(merge, { name: 'Brioches', productCount: 1, listItemCount: 1 })
  })

  test('refuses kinds compared on different bases, or a kind with itself', async ({ assert }) => {
    const rice = await createKind({ name: 'Rice', basis: 'kg' })
    const eggs = await createKind({ name: 'Eggs', basis: 'pcs' })
    await assert.rejects(() => mergeKinds(rice.id, eggs.id), /per pcs and Rice per kg/)
    await assert.rejects(() => mergeKinds(rice.id, rice.id), /into itself/)
  })

  test('unmerging brings the kind back as it was', async ({ assert }) => {
    const { kept, duplicate, deco, plain, item } = await brioches()
    await mergeKinds(kept.id, duplicate.id)
    const [merge] = await listKindMerges(kept.id)

    const again = await unmergeKind(merge.id)
    assert.include(again, {
      name: 'Brioches',
      basis: 'pcs',
      brandMatters: false,
      notes: 'Bakery counter',
      productCount: 1,
    })
    assert.equal(await kindOf(plain.id), again.id)
    assert.equal(await kindOf(deco.id), kept.id)
    assert.equal(await itemKindOf(item.id), again.id)
    assert.include(await getKind(kept.id), { brandMatters: null, notes: 'Plain ones' })
    assert.deepEqual(await listKindMerges(kept.id), [])
  })

  test('unmerging leaves what changed since', async ({ assert }) => {
    const { kept, duplicate, plain } = await brioches()
    const rolls = await createKind({ name: 'Bread rolls', basis: 'pcs' })
    const later = await createProduct({ name: 'Brioche XL', kindId: duplicate.id })
    await mergeKinds(kept.id, duplicate.id)
    // Since the merge: one of its products went to another kind, and the
    // household decided the brand matters
    await updateProduct(later.id, { kindId: rolls.id })
    await updateKind(kept.id, { brandMatters: true })
    const [merge] = await listKindMerges(kept.id)

    const again = await unmergeKind(merge.id)
    assert.equal(await kindOf(plain.id), again.id)
    assert.equal(await kindOf(later.id), rolls.id)
    assert.include(await getKind(kept.id), { brandMatters: true, notes: 'Plain ones' })
  })

  test('over MCP: merge, list the merges, unmerge', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const { kept, duplicate } = await brioches()

    const merged = await callTool(client, token, 'merge_kinds', {
      keepKindId: kept.id,
      duplicateKindId: duplicate.id,
    })
    assert.equal(merged.data.productCount, 2)
    const merges = await callTool(client, token, 'list_kind_merges', { kindId: kept.id })
    assert.equal(merges.data[0].name, 'Brioches')
    const again = await callTool(client, token, 'unmerge_kind', { mergeId: merges.data[0].id })
    assert.equal(again.data.name, 'Brioches')

    // A reader can't merge
    const reader = await memberWithToken(['basket:read'])
    const refused = await callTool(client, reader.token, 'merge_kinds', {
      keepKindId: kept.id,
      duplicateKindId: again.data.id,
    })
    assert.isTrue(refused.isError)
  })
})

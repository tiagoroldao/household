import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Product from '#models/product'
import Trip from '#models/trip'
import ListItem from '#models/list_item'
import { createTrip, addReceipt } from '#services/trips'
import { createShoppingList } from '#services/shopping_lists'
import { createProduct, createStore } from '#services/catalogue'
import { storeUpload } from '#services/receipt_images'
import { accessToken } from '@household/kit/testing'
import { memberWithToken, receiptPhoto } from '#tests/helpers/fixtures'
import { callTool, mcpRequest } from '#tests/helpers/mcp'

test.group('MCP: access', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('refuses requests without a token, or with a wrong one', async ({ client }) => {
    const none = await mcpRequest(client, null, 'tools/list')
    none.assertStatus(401)
    const wrong = await mcpRequest(client, 'hhp_not-a-real-token', 'tools/list')
    wrong.assertStatus(401)
  })

  test('lists the tools with a bearer token', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const response = await mcpRequest(client, token, 'tools/list')
    response.assertStatus(200)
    const names = response.body().result.tools.map((t: { name: string }) => t.name)
    assert.includeMembers(names, [
      'get_overview',
      'list_pending_receipts',
      'get_receipt_image',
      'save_parsed_receipt',
      'create_trip',
      'match_receipt_lines',
      'compare_stores',
      'add_list_items',
    ])
  })

  test('takes the token as the last path segment, for URL-only clients', async ({ client }) => {
    const { token } = await memberWithToken()
    const response = await client
      .post(`/mcp/${token}`)
      .header('Accept', 'application/json, text/event-stream')
      .json({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    response.assertStatus(200)
  })

  test('serves the guidelines as a tool and a resource', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const tool = await mcpRequest(client, token, 'tools/call', {
      name: 'get_guidelines',
      arguments: {},
    })
    const text = tool.body().result.content[0].text
    assert.include(text, 'Variants are separate products')
    const resource = await mcpRequest(client, token, 'resources/read', {
      uri: 'hh://basket/guidelines',
    })
    assert.equal(resource.body().result.contents[0].text, text)
  })

  test('sends the receipt workflow in the handshake', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const response = await mcpRequest(client, token, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    })
    response.assertStatus(200)
    assert.include(response.body().result.instructions, 'save_parsed_receipt')
    assert.include(response.body().result.instructions, 'get_guidelines')
    assert.include(response.body().result.instructions, 'What to clarify with the user')
  })

  test('only POST is served (stateless, no SSE stream)', async ({ client }) => {
    const { token } = await memberWithToken()
    const response = await client.get('/mcp').bearerToken(token)
    response.assertStatus(405)
  })

  test('a failing tool returns a readable tool error', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const result = await callTool(client, token, 'get_trip', { tripId: 999 })
    assert.isTrue(result.isError)
    assert.match(result.text, /^Error:/)
  })

  test('null for an optional argument means left out, unless null means something', async ({
    client,
    assert,
  }) => {
    const { token } = await memberWithToken()
    const product = await createProduct({ name: 'Whole milk', brand: 'Lattebusche', notes: 'UHT' })
    // Gemini sends empty optional arguments as null
    const found = await callTool(client, token, 'search_products', { query: null, limit: null })
    assert.isFalse(found.isError, found.text)
    assert.deepEqual(
      found.data.map((p: { id: number }) => p.id),
      [product.id]
    )
    // A null a parameter takes still counts: it clears the notes and the brand
    const updated = await callTool(client, token, 'update_product', {
      productId: product.id,
      name: null,
      brand: null,
      notes: null,
    })
    assert.isFalse(updated.isError, updated.text)
    assert.include(updated.data, { name: 'Whole milk', brand: null, notes: null })
  })
})

test.group('MCP: the receipt workflow', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('reads a pending receipt and saves its lines', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const list = await createShoppingList('Weekly', ['Whole milk', 'Bread'])
    const trip = await createTrip({ shoppingListId: list.id, date: '2037-03-02' })
    const stored = await storeUpload(await receiptPhoto(400, 1400))
    const receipt = await addReceipt(trip.id, stored.fileName, stored.mime)

    // 1. pending receipts
    const pending = await callTool(client, token, 'list_pending_receipts')
    assert.deepEqual(
      pending.data.map((r: { receiptId: number }) => r.receiptId),
      [receipt.id]
    )

    // 2. the photo, sliced: 400 × 1400 is cut into 3 parts
    const image = await mcpRequest(client, token, 'tools/call', {
      name: 'get_receipt_image',
      arguments: { receiptId: receipt.id },
    })
    const content = image.body().result.content
    assert.equal(JSON.parse(content[0].text).parts, 3)
    assert.lengthOf(
      content.filter((c: { type: string }) => c.type === 'image'),
      3
    )

    // 3. the store
    const store = await callTool(client, token, 'create_store', {
      name: 'Esselunga Viale Piave',
      chain: 'Esselunga',
      aliases: ['ESSELUNGA SPA'],
    })
    const found = await callTool(client, token, 'find_store', { query: 'ESSELUNGA' })
    assert.equal(found.data.matches[0].id, store.data.id)

    // 4–5. save the lines, one a new product with a discount folded in
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      receiptId: receipt.id,
      storeId: store.data.id,
      date: '2037-03-02',
      totalAmount: 3.9,
      items: [
        {
          rawText: 'LATTE PS GRANAROLO 1L',
          newProduct: {
            name: 'Whole milk',
            brand: 'Granarolo',
            category: 'Dairy',
            sizeValue: 1,
            sizeUnit: 'l',
          },
          lineTotal: 1.5,
          discount: 0.2,
        },
        { rawText: 'BANANE', unit: 'kg', quantity: 1.2, lineTotal: 2.4 },
      ],
    })
    assert.isFalse(saved.isError, saved.text)
    assert.equal(saved.data.savedLines, 2)
    assert.equal(saved.data.sumOfLines, 3.9)
    assert.isNull(saved.data.totalMismatch)
    assert.equal(saved.data.listItemsCheckedOff, 1)

    // The trip is parsed
    const savedTrip = await Trip.findOrFail(trip.id)
    assert.equal(savedTrip.status, 'parsed')
    assert.equal(savedTrip.storeId, store.data.id)
    const milk = await Product.findByOrFail('name', 'Whole milk')
    // Unit price is before the discount
    const lines = await callTool(client, token, 'get_trip', { tripId: trip.id })
    assert.equal(lines.data.purchases[0].unitPrice, 1.7)

    // Milk was on the list: ticked off and linked
    const milkItem = await ListItem.findByOrFail('text', 'Whole milk')
    assert.isTrue(Boolean(milkItem.checked))
    assert.equal(milkItem.productId, milk.id)

    // 6. next time, the text is a receipt name at the chain
    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: ['LATTE PS GRANAROLO 1L'],
      storeId: store.data.id,
    })
    assert.equal(match.data[0].receiptName.productId, milk.id)
    assert.equal(match.data[0].receiptName.where, 'Esselunga')
  })

  test('reports a total that does not add up', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const trip = await createTrip({ date: '2037-03-02' })
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      totalAmount: 10,
      items: [{ rawText: 'PANE', lineTotal: 2.5 }],
    })
    assert.equal(saved.data.totalMismatch, -7.5)
  })

  test('re-parsing a receipt replaces its lines', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const trip = await createTrip({ date: '2037-03-02' })
    const stored = await storeUpload(await receiptPhoto(600, 800))
    const receipt = await addReceipt(trip.id, stored.fileName, stored.mime)
    const items = [{ rawText: 'PANE', lineTotal: 2.5 }]
    await callTool(client, token, 'save_parsed_receipt', { receiptId: receipt.id, items })
    await callTool(client, token, 'save_parsed_receipt', { receiptId: receipt.id, items })
    const got = await callTool(client, token, 'get_trip', { tripId: trip.id })
    assert.lengthOf(got.data.purchases, 1)
  })
})

test.group('MCP: receipt names', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  /** Two Emisfero stores and a Lidl, a trip at the first, and a member's token */
  async function setup() {
    const { token } = await memberWithToken()
    const emisfero = await createStore({ name: 'Emisfero Vittorio Veneto', chain: 'Emisfero' })
    const emisferoBis = await createStore({ name: 'Emisfero Conegliano', chain: ' emisfero ' })
    const lidl = await createStore({ name: 'Lidl Treviso', chain: 'Lidl' })
    const size7 = await createProduct({ name: 'Baby Dry nappies, size 7', brand: 'Pampers' })
    const size5 = await createProduct({ name: 'Baby Dry nappies, size 5', brand: 'Pampers' })
    const trip = await createTrip({ storeId: emisfero.id, date: '2037-03-02' })
    return { token, emisfero, emisferoBis, lidl, size7, size5, trip }
  }

  test("a chain's stores share its receipt names, notes included", async ({ client, assert }) => {
    const { token, emisfero, emisferoBis, lidl, size7 } = await setup()
    const set = await callTool(client, token, 'set_receipt_name', {
      storeId: emisfero.id,
      text: 'MUT.B.DRY XXL PAMP',
      productId: size7.id,
      note: 'XXL = size 7; the receipt does not print the size',
    })
    assert.equal(set.data.status, 'created')

    // Another store of the chain, the text printed with other punctuation
    const sameChain = await callTool(client, token, 'match_receipt_lines', {
      lines: ['MUT.B.DRY  XXL PAMP.'],
      storeId: emisferoBis.id,
    })
    assert.equal(sameChain.data[0].receiptName.productId, size7.id)
    assert.equal(
      sameChain.data[0].receiptName.note,
      'XXL = size 7; the receipt does not print the size'
    )

    // At another chain it is only a hint
    const otherChain = await callTool(client, token, 'match_receipt_lines', {
      lines: ['MUT.B.DRY XXL PAMP'],
      storeId: lidl.id,
    })
    assert.isNull(otherChain.data[0].receiptName)
    assert.deepEqual(
      otherChain.data[0].elsewhere.map((r: { where: string }) => r.where),
      ['Emisfero']
    )
  })

  test('saving a line learns its text at the chain', async ({ client, assert }) => {
    const { token, emisfero, size5, trip } = await setup()
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: 'MUT.BABY DRY PAMPERS', productId: size5.id, lineTotal: 14.9 }],
    })
    assert.deepEqual(saved.data.receiptNameConflicts, [])
    const names = await callTool(client, token, 'list_receipt_names', { storeId: emisfero.id })
    assert.deepEqual(
      names.data.map((r: { text: string; productId: number }) => [r.text, r.productId]),
      [['MUT.BABY DRY PAMPERS', size5.id]]
    )
  })

  test('a line that contradicts a receipt name is saved, but the name is kept', async ({
    client,
    assert,
  }) => {
    const { token, emisfero, size5, size7, trip } = await setup()
    await callTool(client, token, 'set_receipt_name', {
      storeId: emisfero.id,
      text: 'MUT.B.DRY XXL PAMP',
      productId: size7.id,
      note: 'XXL = size 7',
    })
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: 'MUT.B.DRY XXL PAMP', productId: size5.id, lineTotal: 14.9 }],
    })
    assert.deepEqual(saved.data.receiptNameConflicts, [
      {
        text: 'MUT.B.DRY XXL PAMP',
        where: 'Emisfero',
        knownAs: { text: 'MUT.B.DRY XXL PAMP', pattern: false },
        current: [
          {
            productId: size7.id,
            productName: 'Baby Dry nappies, size 7',
            note: 'XXL = size 7',
          },
        ],
        proposed: { productId: size5.id, productName: 'Baby Dry nappies, size 5' },
      },
    ])
    const lines = await callTool(client, token, 'get_trip', { tripId: trip.id })
    assert.equal(lines.data.purchases[0].productId, size5.id)
    const names = await callTool(client, token, 'list_receipt_names', { productId: size7.id })
    assert.lengthOf(names.data, 1)
  })

  test('only an explicit override repoints a receipt name', async ({ client, assert }) => {
    const { token, emisfero, size5, size7 } = await setup()
    const args = { storeId: emisfero.id, text: 'MUT.B.DRY XXL PAMP' }
    await callTool(client, token, 'set_receipt_name', {
      ...args,
      productId: size7.id,
      note: 'XXL = size 7',
    })

    const refused = await callTool(client, token, 'set_receipt_name', {
      ...args,
      productId: size5.id,
    })
    assert.equal(refused.data.status, 'conflict')
    const kept = await callTool(client, token, 'list_receipt_names', { storeId: emisfero.id })
    assert.equal(kept.data[0].productId, size7.id)

    const overridden = await callTool(client, token, 'set_receipt_name', {
      ...args,
      productId: size5.id,
      override: true,
    })
    assert.equal(overridden.data.status, 'overridden')
    // The old note was about the old product
    assert.include(overridden.data.receiptName, { productId: size5.id, note: null })
  })

  test('re-linking a line reports a conflict; with override it repoints', async ({
    client,
    assert,
  }) => {
    const { token, size5, size7, trip } = await setup()
    await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: 'MUT.B.DRY XXL PAMP', productId: size5.id, lineTotal: 14.9 }],
    })
    const saved = await callTool(client, token, 'get_trip', { tripId: trip.id })
    const [line] = saved.data.purchases

    const relinked = await callTool(client, token, 'update_purchase', {
      purchaseId: line.id,
      productId: size7.id,
    })
    assert.equal(relinked.data.purchase.productId, size7.id)
    assert.equal(relinked.data.receiptName.status, 'conflict')

    const overridden = await callTool(client, token, 'update_purchase', {
      purchaseId: line.id,
      productId: size7.id,
      overrideReceiptName: true,
    })
    assert.equal(overridden.data.receiptName.status, 'overridden')
    assert.equal(overridden.data.receiptName.receiptName.productId, size7.id)
  })

  test('merging products moves their receipt names', async ({ client, assert }) => {
    const { token, emisfero, size5, size7 } = await setup()
    await callTool(client, token, 'set_receipt_name', {
      storeId: emisfero.id,
      text: 'MUT.BABY DRY PAMPERS',
      productId: size5.id,
    })
    await callTool(client, token, 'merge_products', {
      keepProductId: size7.id,
      duplicateProductId: size5.id,
    })
    const names = await callTool(client, token, 'list_receipt_names', { productId: size7.id })
    assert.deepEqual(
      names.data.map((r: { text: string }) => r.text),
      ['MUT.BABY DRY PAMPERS']
    )
  })

  test('an ambiguous text gives its meanings, not an answer', async ({ client, assert }) => {
    const { token, emisfero, size5, size7, trip } = await setup()
    const text = 'MUT.BABY DRY'
    const name = { storeId: emisfero.id, text }
    await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: text, productId: size5.id, lineTotal: 14.9 }],
    })
    const added = await callTool(client, token, 'set_receipt_name', {
      ...name,
      productId: size7.id,
      note: 'size 7, about 18 EUR',
      alsoMeans: true,
    })
    assert.equal(added.data.status, 'created')
    assert.deepEqual(added.data.receiptName.alsoMeans, [
      { productId: size5.id, productName: 'Baby Dry nappies, size 5' },
    ])

    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: [text],
      storeId: emisfero.id,
    })
    assert.isNull(match.data[0].receiptName)
    assert.deepEqual(match.data[0].ambiguous, [
      {
        productId: size5.id,
        productName: 'Baby Dry nappies, size 5',
        note: null,
        lastPrice: { unitPrice: 14.9, unit: 'pcs', date: '2037-03-02' },
      },
      {
        productId: size7.id,
        productName: 'Baby Dry nappies, size 7',
        note: 'size 7, about 18 EUR',
        lastPrice: null,
      },
    ])
  })

  test('an ambiguous line waits for its product, then takes any of its meanings', async ({
    client,
    assert,
  }) => {
    const { token, emisfero, size5, size7, trip } = await setup()
    const name = { storeId: emisfero.id, text: 'MUT.BABY DRY' }
    await callTool(client, token, 'set_receipt_name', { ...name, productId: size5.id })
    await callTool(client, token, 'set_receipt_name', {
      ...name,
      productId: size7.id,
      alsoMeans: true,
    })
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [
        { rawText: 'MUT.BABY DRY', lineTotal: 18 },
        { rawText: 'MUT.BABY DRY', productId: size5.id, lineTotal: 14.9 },
        { rawText: 'PANE', lineTotal: 2 },
      ],
    })
    assert.deepEqual(saved.data.receiptNameConflicts, [])
    assert.lengthOf(saved.data.ambiguousLines, 1)
    const [open] = saved.data.ambiguousLines
    assert.equal(open.text, 'MUT.BABY DRY')
    assert.deepEqual(
      open.meanings.map((m: { productId: number }) => m.productId),
      [size5.id, size7.id]
    )

    const linked = await callTool(client, token, 'update_purchase', {
      purchaseId: open.purchaseId,
      productId: size7.id,
    })
    assert.equal(linked.data.purchase.productId, size7.id)
    assert.equal(linked.data.receiptName.status, 'unchanged')
    const names = await callTool(client, token, 'list_receipt_names', { storeId: emisfero.id })
    assert.lengthOf(names.data, 2)
  })

  test('a third product is still a conflict; override leaves one meaning', async ({
    client,
    assert,
  }) => {
    const { token, emisfero, size5, size7 } = await setup()
    const size6 = await createProduct({ name: 'Baby Dry nappies, size 6', brand: 'Pampers' })
    const name = { storeId: emisfero.id, text: 'MUT.BABY DRY' }
    await callTool(client, token, 'set_receipt_name', { ...name, productId: size5.id })
    await callTool(client, token, 'set_receipt_name', {
      ...name,
      productId: size7.id,
      note: 'size 7',
      alsoMeans: true,
    })
    const refused = await callTool(client, token, 'set_receipt_name', {
      ...name,
      productId: size6.id,
    })
    assert.equal(refused.data.status, 'conflict')
    assert.lengthOf(refused.data.conflict.current, 2)

    const only = await callTool(client, token, 'set_receipt_name', {
      ...name,
      productId: size7.id,
      override: true,
    })
    assert.equal(only.data.status, 'overridden')
    const names = await callTool(client, token, 'list_receipt_names', { storeId: emisfero.id })
    assert.lengthOf(names.data, 1)
    assert.include(names.data[0], { productId: size7.id, note: 'size 7' })
  })

  test('a pattern recognises a text whose weight changes, and replaces what it covers', async ({
    client,
    assert,
  }) => {
    const { token, emisfero, size5: other, trip } = await setup()
    const bread = await createProduct({ name: 'Mantovana bread' })
    const first = 'PANE T. 0 MANTOVANA 0.213kg NETTO x EUR 3.99/kg'
    await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: first, productId: bread.id, lineTotal: 0.85 }],
    })
    const pattern = { storeId: emisfero.id, text: 'PANE T. * MANTOVANA *', pattern: true }
    const set = await callTool(client, token, 'set_receipt_name', {
      ...pattern,
      productId: bread.id,
    })
    assert.equal(set.data.status, 'created')
    assert.deepEqual(set.data.replaced, [first])

    const next = 'PANE T. O MANTOVANA 0.138kg NETTO x EUR 4.10/kg'
    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: [next],
      storeId: emisfero.id,
    })
    assert.include(match.data[0].receiptName, { productId: bread.id, pattern: true })

    // A line it covers is not learnt again; another product is a conflict with it
    const saved = await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [
        { rawText: next, productId: bread.id, lineTotal: 0.57 },
        { rawText: next, productId: other.id, lineTotal: 0.57 },
      ],
    })
    assert.lengthOf(saved.data.receiptNameConflicts, 1)
    assert.deepEqual(saved.data.receiptNameConflicts[0].knownAs, {
      text: pattern.text,
      pattern: true,
    })
    const names = await callTool(client, token, 'list_receipt_names', { storeId: emisfero.id })
    assert.deepEqual(
      names.data.map((r: { text: string }) => r.text),
      [pattern.text]
    )
  })

  test('the exact text wins over a pattern, and a longer pattern over a shorter', async ({
    client,
    assert,
  }) => {
    const { token, emisfero, size5: a, size7: b } = await setup()
    const c = await createProduct({ name: 'Milk bread' })
    const set = (text: string, productId: number, pattern: boolean) =>
      callTool(client, token, 'set_receipt_name', {
        storeId: emisfero.id,
        text,
        productId,
        pattern,
      })
    await set('PANE *', a.id, true)
    await set('PANE AL LATTE *', b.id, true)
    await set('PANE AL LATTE BIO', c.id, false)
    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: ['PANE COMUNE', 'PANE AL LATTE 0.5kg', 'PANE AL LATTE BIO'],
      storeId: emisfero.id,
    })
    assert.deepEqual(
      match.data.map((m: { receiptName: { productId: number } }) => m.receiptName.productId),
      [a.id, b.id, c.id]
    )
  })
})

test.group('MCP: fixing a line', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a new weight re-prices the line per kg', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const trip = await createTrip({ date: '2037-03-02' })
    await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [{ rawText: 'FUSI POLLO', lineTotal: 4.26 }],
    })
    const saved = await callTool(client, token, 'get_trip', { tripId: trip.id })
    const [line] = saved.data.purchases
    const fixed = await callTool(client, token, 'update_purchase', {
      purchaseId: line.id,
      quantity: 0.749,
      unit: 'kg',
    })
    assert.equal(fixed.data.purchase.unitPrice, 5.6876)
    assert.isNull(fixed.data.receiptName)
  })
})

test.group('MCP: chains', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test("a chain's branches share it, whatever the chain's spelling", async ({ assert }) => {
    const one = await createStore({ name: 'Emisfero Vittorio Veneto', chain: 'Emisfero' })
    const two = await createStore({ name: 'Emisfero Conegliano', chain: ' EMISFERO ' })
    const other = await createStore({ name: 'Lidl Treviso', chain: 'Lidl' })
    const none = await createStore({ name: 'Market' })
    assert.equal(two.chainId, one.chainId)
    assert.notEqual(other.chainId, one.chainId)
    assert.isNull(none.chainId)
    assert.equal(two.chain, 'Emisfero')
  })

  test("chain notes reach whoever reads that chain's receipts", async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const store = await createStore({ name: 'Emisfero Vittorio Veneto', chain: 'Emisfero' })
    const notes = 'Repeated items print as separate lines. Counter goods print no weight.'
    const updated = await callTool(client, token, 'update_chain', {
      chainId: store.chainId,
      notes,
    })
    assert.deepEqual(updated.data.stores, [{ id: store.id, name: 'Emisfero Vittorio Veneto' }])

    const found = await callTool(client, token, 'find_store', { query: 'EMISFERO' })
    assert.equal(found.data.matches[0].chainNotes, notes)

    const branded = await callTool(client, token, 'update_chain', {
      chainId: store.chainId,
      ownBrands: ['Selex', 'selex '],
    })
    assert.deepEqual(branded.data.ownBrands, ['Selex'])
    assert.equal(branded.data.notes, notes)
    const again = await callTool(client, token, 'find_store', { query: 'EMISFERO' })
    assert.deepEqual(again.data.matches[0].chainOwnBrands, ['Selex'])

    const trip = await createTrip({ storeId: store.id, date: '2037-03-02' })
    const stored = await storeUpload(await receiptPhoto(600, 800))
    const receipt = await addReceipt(trip.id, stored.fileName, stored.mime)
    const image = await mcpRequest(client, token, 'tools/call', {
      name: 'get_receipt_image',
      arguments: { receiptId: receipt.id },
    })
    assert.equal(JSON.parse(image.body().result.content[0].text).chainNotes, notes)
  })
})

test.group('MCP: kinds', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a kind is created, found, and given to a new product while saving', async ({
    client,
    assert,
  }) => {
    const { token } = await memberWithToken()
    const kind = await callTool(client, token, 'create_kind', { name: 'Basmati rice', basis: 'kg' })
    const found = await callTool(client, token, 'list_kinds', { query: 'BASMATI' })
    assert.equal(found.data[0].id, kind.data.id)

    const trip = await createTrip({ date: '2037-03-02' })
    await callTool(client, token, 'save_parsed_receipt', {
      tripId: trip.id,
      items: [
        {
          rawText: 'RISO BASMATI SCOTTI 1KG',
          newProduct: {
            name: 'Basmati rice',
            brand: 'Scotti',
            sizeValue: 1,
            sizeUnit: 'kg',
            kindId: kind.data.id,
          },
          lineTotal: 3.2,
        },
      ],
    })
    const prices = await callTool(client, token, 'get_kind_prices', { kindId: kind.data.id })
    assert.deepEqual(
      prices.data.products.map((p: { brand: string; comparable: boolean }) => [
        p.brand,
        p.comparable,
      ]),
      [['Scotti', true]]
    )
  })
})

test.group('MCP: whether a brand matters', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('is undecided until set, and reaches match_receipt_lines', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const cola = await callTool(client, token, 'create_kind', { name: 'Cola', basis: 'l' })
    assert.isNull(cola.data.brandMatters)
    const grana = await callTool(client, token, 'create_kind', {
      name: 'Grana Padano',
      basis: 'kg',
      brandMatters: false,
    })
    assert.isFalse(grana.data.brandMatters)

    const set = await callTool(client, token, 'update_kind', {
      kindId: cola.data.id,
      brandMatters: true,
    })
    assert.isTrue(set.data.brandMatters)

    await createProduct({ name: 'Cola', brand: 'Coca-Cola', kindId: cola.data.id })
    await createProduct({ name: 'Grana Padano DOP', kindId: grana.data.id })
    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: ['COCA COLA 1.5L', 'GRANA PADANO DOP'],
    })
    assert.isTrue(match.data[0].candidates[0].kindBrandMatters)
    assert.isFalse(match.data[1].candidates[0].kindBrandMatters)
  })
})

test.group('MCP: household access boundaries', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('refuses a token for another app', async ({ client }) => {
    const token = await accessToken({ audience: 'http://journal.test' })
    const response = await mcpRequest(client, token, 'tools/list')
    response.assertStatus(401)
  })

  test('read-only clients see only read tools', async ({ client, assert }) => {
    const { token } = await memberWithToken(['basket:read'])
    const response = await mcpRequest(client, token, 'tools/list')
    const names = response.body().result.tools.map((t: { name: string }) => t.name)
    assert.includeMembers(names, [
      'get_overview',
      'list_trips',
      'match_receipt_lines',
      'get_guidelines',
    ])
    assert.notInclude(names, 'save_parsed_receipt')
    assert.notInclude(names, 'create_trip')
    const refused = await callTool(client, token, 'create_trip', {})
    assert.isTrue(refused.isError)
  })

  test('trips carry their link, which reads as a summary', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const trip = await callTool(client, token, 'create_trip', { title: 'Weekly shop' })
    assert.equal(trip.data.uri, `hh://basket/trip/${trip.data.id}`)
    const summary = await client.get('/links/summary').qs({ uri: trip.data.uri }).bearerToken(token)
    summary.assertStatus(200)
    assert.containSubset(summary.body(), {
      type: 'trip',
      title: 'Weekly shop',
      url: `http://localhost:3334/trips/${trip.data.id}`,
    })
    const manifest = await client.get('/.well-known/household-app.json')
    assert.deepEqual(
      manifest.body().links.types.map((t: { type: string }) => t.type),
      ['trip', 'product', 'kind', 'list']
    )
  })
})

import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Product from '#models/product'
import Trip from '#models/trip'
import ListItem from '#models/list_item'
import { createTrip, addReceipt } from '#services/trips'
import { createShoppingList } from '#services/shopping_lists'
import { storeUpload } from '#services/receipt_images'
import { memberWithToken, receiptPhoto } from '#tests/helpers/fixtures'
import { callTool, mcpRequest } from '#tests/helpers/mcp'

test.group('MCP: access', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('refuses requests without a token, or with a wrong one', async ({ client }) => {
    const none = await mcpRequest(client, null, 'tools/list')
    none.assertStatus(401)
    const wrong = await mcpRequest(client, 'bsk_1.not-a-real-secret', 'tools/list')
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

  test('sends the receipt workflow in the handshake', async ({ client, assert }) => {
    const { token } = await memberWithToken()
    const response = await mcpRequest(client, token, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    })
    response.assertStatus(200)
    assert.include(response.body().result.instructions, 'save_parsed_receipt')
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

    // The trip is parsed, the product learnt its receipt text
    const savedTrip = await Trip.findOrFail(trip.id)
    assert.equal(savedTrip.status, 'parsed')
    assert.equal(savedTrip.storeId, store.data.id)
    const milk = await Product.findByOrFail('name', 'Whole milk')
    assert.deepEqual(milk.aliases, ['LATTE PS GRANAROLO 1L'])
    // Unit price is before the discount
    const lines = await callTool(client, token, 'get_trip', { tripId: trip.id })
    assert.equal(lines.data.purchases[0].unitPrice, 1.7)

    // Milk was on the list: ticked off and linked
    const milkItem = await ListItem.findByOrFail('text', 'Whole milk')
    assert.isTrue(Boolean(milkItem.checked))
    assert.equal(milkItem.productId, milk.id)

    // 6. next time, the same receipt text is a known match
    const match = await callTool(client, token, 'match_receipt_lines', {
      lines: ['LATTE PS GRANAROLO 1L'],
      storeId: store.data.id,
    })
    assert.equal(match.data[0].knownMatch.productId, milk.id)
    assert.isTrue(match.data[0].knownMatch.sameStore)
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

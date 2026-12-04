import fs from 'node:fs'
import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import Trip from '#models/trip'
import Receipt from '#models/receipt'
import { createTrip } from '#services/trips'
import { receiptPath } from '#services/receipt_images'
import { createMember, receiptPhoto } from '#tests/helpers/fixtures'

test.group('Trips (web)', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('snapping a receipt starts a trip waiting to be parsed', async ({ client, assert }) => {
    const user = await createMember()
    const response = await client
      .post('/trips')
      .loginAs(user)
      .withCsrfToken()
      .file('photos[0]', await receiptPhoto())
      .redirects(0)

    const trip = await Trip.firstOrFail()
    response.assertHeader('location', `/trips/${trip.id}`)
    assert.equal(trip.status, 'to_parse')
    const receipt = await Receipt.findByOrFail('trip_id', trip.id)
    assert.isTrue(fs.existsSync(receiptPath(receipt.fileName)))
  })

  test('the receipt photo is served to members only', async ({ client }) => {
    const user = await createMember()
    await client
      .post('/trips')
      .loginAs(user)
      .withCsrfToken()
      .file('photos[0]', await receiptPhoto())
    const receipt = await Receipt.firstOrFail()

    const image = await client.get(`/receipts/${receipt.id}/image`).loginAs(user)
    image.assertStatus(200)
    image.assertHeader('content-type', 'image/jpeg')

    const anonymous = await client.get(`/receipts/${receipt.id}/image`).redirects(0)
    anonymous.assertStatus(302)
  })

  test('a file that is not an image is refused', async ({ client, assert }) => {
    const user = await createMember()
    const trip = await createTrip()
    const response = await client
      .post(`/trips/${trip.id}/receipts`)
      .loginAs(user)
      .withCsrfToken()
      .header('referer', `/trips/${trip.id}`)
      .file('photos[0]', Buffer.from('not an image'), { filename: 'notes.txt' })
      .redirects(0)
    response.assertStatus(302)
    assert.lengthOf(await Receipt.all(), 0)
  })

  test('the trip page gets the trip and its report', async ({ client, assert }) => {
    const user = await createMember()
    const trip = await createTrip({ title: 'Saturday shop', date: '2037-03-07' })
    const response = await client.get(`/trips/${trip.id}`).loginAs(user).withInertia()
    response.assertStatus(200)
    response.assertInertiaComponent('trips/show')
    assert.equal(response.inertiaProps.trip.title, 'Saturday shop')
    assert.equal(response.inertiaProps.trip.date, '2037-03-07')
    assert.isNull(response.inertiaProps.report)
  })

  test('a member marks a trip reviewed', async ({ client, assert }) => {
    const user = await createMember()
    const trip = await createTrip()
    await client
      .patch(`/trips/${trip.id}`)
      .loginAs(user)
      .withCsrfToken()
      .json({ status: 'reviewed' })
    const saved = await Trip.findOrFail(trip.id)
    assert.equal(saved.status, 'reviewed')
  })

  test('an unknown status is refused', async ({ client, assert }) => {
    const user = await createMember()
    const trip = await createTrip()
    const response = await client
      .patch(`/trips/${trip.id}`)
      .loginAs(user)
      .withCsrfToken()
      .header('referer', `/trips/${trip.id}`)
      .json({ status: 'paid' })
      .redirects(0)
    response.assertStatus(302)
    const saved = await Trip.findOrFail(trip.id)
    assert.equal(saved.status, 'open')
  })

  test('deleting a trip deletes its photos', async ({ client, assert }) => {
    const user = await createMember()
    await client
      .post('/trips')
      .loginAs(user)
      .withCsrfToken()
      .file('photos[0]', await receiptPhoto())
    const receipt = await Receipt.firstOrFail()
    const file = receiptPath(receipt.fileName)

    await client.delete(`/trips/${receipt.tripId}`).loginAs(user).withCsrfToken()
    assert.isNull(await Trip.find(receipt.tripId))
    assert.isFalse(fs.existsSync(file))
  })
})

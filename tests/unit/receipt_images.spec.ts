import { test } from '@japa/runner'
import { sliceCount } from '#services/receipt_images'

test.group('Receipt images: slicing for vision models', () => {
  test('photos up to twice as tall as wide stay whole', ({ assert }) => {
    assert.equal(sliceCount(1000, 1500), 1)
    assert.equal(sliceCount(1000, 2000), 1)
  })

  test('tall receipts are cut into parts, at most four by default', ({ assert }) => {
    assert.equal(sliceCount(400, 1400), 3)
    assert.equal(sliceCount(400, 6000), 4)
    assert.equal(sliceCount(400, 6000, 6), 6)
  })
})

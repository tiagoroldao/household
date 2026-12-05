import { test } from '@japa/runner'
import { formatSize, normalizedPrice, pctChange } from '#shared/unit_prices'

test.group('Unit prices', () => {
  test('loose goods are priced per kg or litre as sold', ({ assert }) => {
    assert.deepEqual(normalizedPrice({ unit: 'kg', quantity: 0.5, lineTotal: 1.25 }), {
      value: 2.5,
      per: 'kg',
    })
  })

  test('packages are priced per kg / l from their size', ({ assert }) => {
    // 2 × 500 g for €3.00 → €3.00/kg
    assert.deepEqual(
      normalizedPrice(
        { unit: 'pcs', quantity: 2, lineTotal: 3 },
        { sizeValue: 500, sizeUnit: 'g' }
      ),
      { value: 3, per: 'kg' }
    )
    // 75 cl for €1.50 → €2.00/l
    assert.deepEqual(
      normalizedPrice(
        { unit: 'pcs', quantity: 1, lineTotal: 1.5 },
        { sizeValue: 75, sizeUnit: 'cl' }
      ),
      { value: 2, per: 'l' }
    )
  })

  test('without a size, per piece; after discounts', ({ assert }) => {
    assert.deepEqual(normalizedPrice({ unit: 'pcs', quantity: 3, lineTotal: 2.97 }), {
      value: 0.99,
      per: 'pcs',
    })
  })

  test('percentage change', ({ assert }) => {
    assert.equal(pctChange(1.6, 1.5), 6.7)
    assert.equal(pctChange(1.35, 1.5), -10)
  })

  test('sizes print compactly', ({ assert }) => {
    assert.equal(formatSize({ sizeValue: 500, sizeUnit: 'g' }), '500g')
    assert.isNull(formatSize({ sizeValue: null, sizeUnit: null }))
  })
})

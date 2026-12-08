import { test } from '@japa/runner'
import { comparesWith, comparisonFor, isOwnBrand, ownBrandsOf } from '#shared/comparisons'

const own = ownBrandsOf([
  { id: 1, ownBrands: ['Selex'] }, // Emisfero
  { id: 2, ownBrands: ['Consiglia'] }, // Cadoro
  { id: 3, ownBrands: ['Selex', 'Saper di Sapori'] }, // Famila
  { id: 4, ownBrands: [] },
])
const yogurt = { basis: 'kg', brandMatters: true }
const rice = { basis: 'kg', brandMatters: false }

test.group('Comparisons', () => {
  test('own brands are any chain’s, spaces and case ignored', ({ assert }) => {
    assert.isTrue(isOwnBrand(' SELEX ', own))
    assert.isTrue(isOwnBrand('saper di sapori', own))
    assert.isFalse(isOwnBrand('Lattebusche', own))
    assert.isFalse(isOwnBrand(null, own))
  })

  test('what a product compares with', ({ assert }) => {
    assert.equal(comparisonFor({ brand: 'Selex', kind: yogurt }, 'kg', own), 'own_brand')
    assert.equal(comparisonFor({ brand: 'Selex', kind: rice }, 'kg', own), 'own_brand')
    assert.equal(comparisonFor({ brand: 'Muller', kind: yogurt }, 'kg', own), 'brand')
    assert.equal(comparisonFor({ brand: null, kind: yogurt }, 'kg', own), 'product')
    assert.equal(comparisonFor({ brand: 'Scotti', kind: rice }, 'kg', own), 'kind')
    assert.equal(
      comparisonFor({ brand: 'Scotti', kind: { ...rice, brandMatters: null } }, 'kg', own),
      'kind'
    )
    // Not on the kind's basis (no package size), or no kind: the product only
    assert.equal(comparisonFor({ brand: 'Selex', kind: yogurt }, 'pcs', own), 'product')
    assert.equal(comparisonFor({ brand: 'Selex', kind: null }, 'kg', own), 'product')
  })

  test('an own brand meets the own brands of other chains, not other brands', ({ assert }) => {
    const selex = { id: 1, brand: 'Selex' }
    const at = (brand: string | null, chainId: number | null, productId = 9) => ({
      productId,
      brand,
      chainId,
    })
    assert.isTrue(comparesWith('own_brand', selex, at('Consiglia', 2), own))
    assert.isTrue(comparesWith('own_brand', selex, at('Selex', 3, 1), own))
    assert.isFalse(comparesWith('own_brand', selex, at('Muller', 2), own))
    // Consiglia bought somewhere it isn't the own brand
    assert.isFalse(comparesWith('own_brand', selex, at('Consiglia', 1), own))
    assert.isFalse(comparesWith('own_brand', selex, at('Consiglia', null), own))
  })

  test('a brand that matters meets itself, any size', ({ assert }) => {
    const lattebusche = { id: 1, brand: 'Lattebusche' }
    assert.isTrue(
      comparesWith('brand', lattebusche, { productId: 2, brand: 'LATTEBUSCHE', chainId: 2 }, own)
    )
    assert.isFalse(
      comparesWith('brand', lattebusche, { productId: 3, brand: 'Parmalat', chainId: 2 }, own)
    )
    assert.isTrue(
      comparesWith('product', lattebusche, { productId: 1, brand: 'x', chainId: 2 }, own)
    )
    assert.isFalse(
      comparesWith('product', lattebusche, { productId: 2, brand: 'Lattebusche', chainId: 2 }, own)
    )
  })
})

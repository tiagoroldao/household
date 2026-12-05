import { test } from '@japa/runner'
import { hasAlias, normalize, productScore, similarity, tokens } from '#shared/matching'

test.group('Matching: text', () => {
  test('normalises case, accents and punctuation', ({ assert }) => {
    assert.equal(normalize('  Caffè  LAVAZZA, 250g! '), 'caffe lavazza 250g')
  })

  test('tokens drop one-character words', ({ assert }) => {
    assert.deepEqual(tokens('LATTE P S GRANAROLO 1L'), ['latte', 'granarolo', '1l'])
  })

  test('similarity matches receipt abbreviations by prefix', ({ assert }) => {
    assert.equal(similarity('LATTE GRAN', 'Latte Granarolo'), 1)
    assert.equal(similarity('Whole milk', 'Whole milk'), 1)
    assert.equal(similarity('apples', 'bananas'), 0)
    assert.equal(similarity('', 'anything'), 0)
  })

  test('short prefixes do not match', ({ assert }) => {
    // "gr" is under three characters: no prefix match with "granarolo"
    assert.equal(similarity('gr', 'granarolo'), 0)
  })
})

test.group('Matching: products', () => {
  const milk = { name: 'Whole milk', brand: 'Granarolo', aliases: ['LATTE PS GRANAROLO 1L'] }

  test('a known alias scores 1, ignoring case and accents', ({ assert }) => {
    assert.equal(productScore('latte ps granarolo 1l', milk), 1)
  })

  test('brand and name together count', ({ assert }) => {
    assert.isAbove(productScore('Granarolo whole milk', milk), 0.9)
  })

  test('unrelated text scores 0', ({ assert }) => {
    assert.equal(productScore('dish soap', milk), 0)
  })

  test('hasAlias ignores case and accents', ({ assert }) => {
    assert.isTrue(hasAlias(['Caffè Lavazza'], 'CAFFE LAVAZZA'))
    assert.isFalse(hasAlias(['Caffè Lavazza'], 'Caffè Kimbo'))
  })
})

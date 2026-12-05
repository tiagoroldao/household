import { test } from '@japa/runner'
import { normaliseTag, normaliseTags, parseTags, tagsProblem } from '#shared/tags'

test.group('Tags', () => {
  test('are trimmed, lower-case, with single inner spaces, each once', ({ assert }) => {
    assert.equal(normaliseTag('  Front   Yard '), 'front yard')
    assert.deepEqual(normaliseTags(['  Garden ', 'garden', 'Front\tYard', '', 'GARDEN', '  ']), [
      'garden',
      'front yard',
    ])
  })

  test('are typed comma-separated', ({ assert }) => {
    assert.deepEqual(parseTags('outside, Weekly Shop ,, outside'), ['outside', 'weekly shop'])
    assert.deepEqual(parseTags(''), [])
    assert.deepEqual(parseTags(null), [])
  })

  test('are refused when too long or too many', ({ assert }) => {
    assert.isNull(tagsProblem(['a'.repeat(40)]))
    assert.include(tagsProblem(['a'.repeat(41)])!, 'too long')
    const eleven = Array.from({ length: 11 }, (_, i) => `t${i}`)
    assert.isNull(tagsProblem(eleven.slice(0, 10)))
    assert.equal(tagsProblem(eleven), 'At most 10 tags on a chore.')
  })
})

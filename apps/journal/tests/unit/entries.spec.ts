import { test } from '@japa/runner'
import { bodySegments, linksInBody, normaliseTags, parseTags } from '#shared/entries'

test.group('Entry rules', () => {
  test('normalises tags', ({ assert }) => {
    assert.deepEqual(normaliseTags([' Holiday ', '#kids', 'holiday', '', '#']), ['holiday', 'kids'])
    assert.deepEqual(parseTags('beach, Sun #sea\nsea'), ['beach', 'sun', 'sea'])
    assert.deepEqual(parseTags(null), [])
  })

  test('cuts a body into text and hh:// links', ({ assert }) => {
    assert.deepEqual(bodySegments('See hh://basket/trip/12, then (hh://chores/chore/3).'), [
      { text: 'See ', link: false },
      { text: 'hh://basket/trip/12', link: true },
      { text: ', then (', link: false },
      { text: 'hh://chores/chore/3', link: true },
      { text: ').', link: false },
    ])
    assert.deepEqual(linksInBody('At hh://basket/trip/12. Again hh://basket/trip/12!'), [
      'hh://basket/trip/12',
    ])
    assert.deepEqual(bodySegments('No links'), [{ text: 'No links', link: false }])
  })
})

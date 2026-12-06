import { test } from '@japa/runner'
import { checkFactData, describeFact, FACT_TYPES, followEntry } from '#shared/facts'
import { FACETS } from '#shared/entries'

test.group('Fact rules', () => {
  test('checks data against its type, and cleans it', ({ assert }) => {
    assert.deepEqual(
      checkFactData('health.medication', { name: ' ibuprofen ', dose: '2.5', unit: 'ml' }),
      { data: { name: 'ibuprofen', dose: 2.5, unit: 'ml' } }
    )
    assert.deepEqual(checkFactData('health.temperature', { value: 'hot', unit: 'C' }), {
      problems: ['health.temperature.value is a number'],
    })
    assert.deepEqual(checkFactData('weather', {}), { problems: ['Unknown fact type "weather"'] })
  })

  test('moves facts that took the entry’s day or one person with it', ({ assert }) => {
    const facts = [
      { day: '2037-01-01', person: 'ana' },
      { day: '2036-12-31', person: 'ana' },
      { day: '2037-01-01', person: 'leo' },
    ]
    const before = { day: '2037-01-01', people: ['ana'] }
    assert.deepEqual(followEntry(facts, before, { day: '2037-01-02', people: ['bea'] }), [
      { day: '2037-01-02', person: 'bea' },
      { day: '2036-12-31', person: 'bea' },
      { day: '2037-01-02', person: 'leo' },
    ])
    // From one person to several (or none), who a fact is about stays
    assert.deepEqual(
      followEntry(facts, before, { day: '2037-01-01', people: ['ana', 'bea'] }).map(
        (f) => f.person
      ),
      ['ana', 'ana', 'leo']
    )
  })

  test('describes facts for reading', ({ assert }) => {
    assert.equal(describeFact('health.temperature', { value: 38.6, unit: 'C' }), '38.6 °C')
    assert.equal(
      describeFact('health.medication', { name: 'paracetamol', dose: 5, unit: 'ml' }),
      'paracetamol 5 ml'
    )
    assert.equal(describeFact('milestone', { what: 'first steps' }), 'first steps')
  })

  test('every type belongs to a facet and is under its name', ({ assert }) => {
    for (const [name, spec] of Object.entries(FACT_TYPES)) {
      assert.include(FACETS, spec.facet, name)
      if (name.includes('.')) assert.isTrue(name.startsWith(`${spec.facet}.`), name)
    }
  })
})

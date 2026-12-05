import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * "Every N days" (`interval`) chores become "every N days, counted from
 * when it was last done", which is how they behaved (apps/chores/docs/adr/0001).
 * Their next due day stays. One way: `down` turns back only the chores that
 * still read the same as an interval.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.raw(`
      UPDATE chores
      SET schedule = json_object(
        'kind', 'every',
        'count', json_extract(schedule, '$.days'),
        'unit', 'days',
        'fromLastDone', json('true')
      )
      WHERE json_extract(schedule, '$.kind') = 'interval'
    `)
  }

  async down() {
    this.schema.raw(`
      UPDATE chores
      SET schedule = json_object('kind', 'interval', 'days', json_extract(schedule, '$.count'))
      WHERE json_extract(schedule, '$.kind') = 'every'
        AND json_extract(schedule, '$.unit') = 'days'
        AND json_extract(schedule, '$.fromLastDone') = 1
    `)
  }
}

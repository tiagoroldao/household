import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Facets, times, threads and facts (docs/adr/0001-facets-facts-threads.md).
 *
 * `entries` gains plain columns (ALTER TABLE ADD COLUMN, no rebuild): facts
 * now reference entries, so the table must never be rebuilt
 * (CODING_STANDARDS.md). `entries.thread_id` has no REFERENCES clause:
 * SQLite can't drop a column that is part of a foreign key, which `down`
 * needs; the service detaches entries when a thread is deleted.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('threads', (table) => {
      table.increments('id')
      // The hub's person id of who opened it
      table.string('created_by').notNullable()
      table.string('title').notNullable()
      table.string('facet', 16).notNullable().defaultTo('other')
      table.string('visibility', 16).notNullable().defaultTo('private')
      // JSON array (text): person ids it is about
      table.text('people').notNullable().defaultTo('[]')
      // open or closed
      table.string('status', 8).notNullable().defaultTo('open')
      table.string('start_day', 10).notNullable()
      table.string('end_day', 10).nullable()
      table.text('notes').nullable()
      // hh:// link to the record this thread became in another app
      table.string('extracted_to').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['status'])
    })

    this.schema.raw("ALTER TABLE entries ADD COLUMN facet TEXT NOT NULL DEFAULT 'other'")
    this.schema.raw('ALTER TABLE entries ADD COLUMN at TEXT')
    this.schema.raw('ALTER TABLE entries ADD COLUMN thread_id INTEGER')
    this.schema.raw('ALTER TABLE entries ADD COLUMN extracted_to TEXT')
    this.schema.raw('CREATE INDEX entries_facet_index ON entries (facet)')
    this.schema.raw('CREATE INDEX entries_thread_id_index ON entries (thread_id)')

    this.schema.createTable('facts', (table) => {
      table.increments('id')
      table
        .integer('entry_id')
        .notNullable()
        .references('id')
        .inTable('entries')
        .onDelete('CASCADE')
      // The fact type, from shared/facts.ts: health.temperature, milestone…
      table.string('type', 64).notNullable()
      // The hub's person id it is about; null for facts about no one person
      table.string('person').nullable()
      table.string('day', 10).notNullable()
      // HH:MM, the member's time; null when not known
      table.string('at', 5).nullable()
      // JSON object (text), checked against the type
      table.text('data').notNullable().defaultTo('{}')
      table.index(['type', 'day'])
      table.index(['person', 'day'])
      table.index(['entry_id'])
    })
  }

  async down() {
    this.schema.dropTable('facts')
    this.schema.raw('DROP INDEX entries_thread_id_index')
    this.schema.raw('DROP INDEX entries_facet_index')
    this.schema.raw('ALTER TABLE entries DROP COLUMN extracted_to')
    this.schema.raw('ALTER TABLE entries DROP COLUMN thread_id')
    this.schema.raw('ALTER TABLE entries DROP COLUMN at')
    this.schema.raw('ALTER TABLE entries DROP COLUMN facet')
    this.schema.dropTable('threads')
  }
}

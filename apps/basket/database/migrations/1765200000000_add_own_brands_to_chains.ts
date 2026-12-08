import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A chain's own brands (Selex at Emisfero, Consiglia at Cadoro): the
 * brands whose products compare with other chains' own brands
 * (docs/adr/0007-own-brands.md). A JSON array of names.
 *
 * Dropped with native DROP COLUMN: knex's dropColumn rebuilds `chains`,
 * and with foreign keys on that would cascade to stores (ADR 0004).
 */
export default class extends BaseSchema {
  protected tableName = 'chains'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.text('own_brands').notNullable().defaultTo('[]')
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery('ALTER TABLE chains DROP COLUMN own_brands')
    })
  }
}

import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Whether the brand is part of what a kind is (a soda) or not (Grana
 * Padano); null until the household says (docs/adr/0006-kinds.md).
 *
 * Dropped with native DROP COLUMN: knex's dropColumn rebuilds `kinds`, and
 * with foreign keys on that clears every product's kind (ADR 0004).
 */
export default class extends BaseSchema {
  protected tableName = 'kinds'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.boolean('brand_matters').nullable()
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery('ALTER TABLE kinds DROP COLUMN brand_matters')
    })
  }
}

import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Kinds: what the household shops for ("Basmati rice"), grouping the
 * products that compare on a basis (docs/adr/0006-kinds.md). Products and
 * list items point at one.
 */
export default class extends BaseSchema {
  /**
   * Foreign key columns are added with plain ALTER TABLE, and dropped with
   * foreign keys off: a table rebuild with them on would cascade to
   * purchases and list items (ADR 0004). Outside a transaction, or the
   * pragma does nothing.
   */
  static disableTransactions = true

  async up() {
    this.schema.createTable('kinds', (table) => {
      table.increments('id')
      table.string('name').notNullable()
      // kg | l | pcs: what prices of this kind are compared per
      table.string('basis').notNullable()
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    this.defer(async (db) => {
      for (const t of ['products', 'list_items']) {
        await db.rawQuery(
          `ALTER TABLE ${t} ADD COLUMN kind_id INTEGER NULL REFERENCES kinds(id) ON DELETE SET NULL`
        )
      }
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery('PRAGMA foreign_keys = OFF')
      for (const t of ['products', 'list_items']) {
        await db.schema.alterTable(t, (table) => {
          table.dropForeign(['kind_id'])
          table.dropColumn('kind_id')
        })
      }
      await db.rawQuery('PRAGMA foreign_keys = ON')
    })
    this.schema.dropTable('kinds')
  }
}

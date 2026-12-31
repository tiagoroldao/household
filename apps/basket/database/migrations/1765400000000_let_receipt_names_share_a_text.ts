import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A text can mean several products at a chain: unique per product, no
 * longer per text (docs/adr/0009-ambiguous-receipt-names-and-patterns.md).
 * Only indexes change, so SQLite doesn't rebuild the table.
 */
export default class extends BaseSchema {
  protected tableName = 'receipt_names'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['scope', 'text_key'])
      table.unique(['scope', 'text_key', 'product_id'])
    })
  }

  async down() {
    // One meaning per text again: the latest recorded stays
    this.schema.raw(
      'DELETE FROM receipt_names WHERE id NOT IN (SELECT MAX(id) FROM receipt_names GROUP BY scope, text_key)'
    )
    this.schema.alterTable(this.tableName, (table) => {
      table.dropUnique(['scope', 'text_key', 'product_id'])
      table.unique(['scope', 'text_key'])
    })
  }
}

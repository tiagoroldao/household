import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * A log of kind merges, to undo one (docs/adr/0008-merging-kinds.md): the
 * merged kind as it was, which products and list items it had, and the
 * kept kind's brand rule and notes before and after. Deleted with the
 * kind it was merged into.
 */
export default class extends BaseSchema {
  protected tableName = 'kind_merges'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('into_kind_id')
        .notNullable()
        .references('id')
        .inTable('kinds')
        .onDelete('CASCADE')
      // The merged kind as it was
      table.integer('merged_kind_id').notNullable()
      table.string('name').notNullable()
      table.string('basis').notNullable()
      table.boolean('brand_matters').nullable()
      table.text('notes').nullable()
      // JSON: the ids that moved, and { brandMatters, notes } of the kept kind
      table.text('product_ids').notNullable()
      table.text('list_item_ids').notNullable()
      table.text('into_before').notNullable()
      table.text('into_after').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

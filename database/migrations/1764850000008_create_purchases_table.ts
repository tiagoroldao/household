import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * One line of a receipt: what was bought on a Trip, and what it cost.
 */
export default class extends BaseSchema {
  protected tableName = 'purchases'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('trip_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('trips')
        .onDelete('CASCADE')
      table
        .integer('receipt_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('receipts')
        .onDelete('SET NULL')
      table
        .integer('product_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('products')
        .onDelete('SET NULL')
      // The line as printed on the receipt
      table.string('raw_text').nullable()
      // Pieces, or kg / l when unit is kg or l
      table.float('quantity').notNullable().defaultTo(1)
      table.string('unit').notNullable().defaultTo('pcs')
      // Price per piece / kg / l before discount
      table.float('unit_price').nullable()
      // Amount actually paid for the line, after discount
      table.float('line_total').notNullable()
      table.float('discount').notNullable().defaultTo(0)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['product_id'])
      table.index(['trip_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

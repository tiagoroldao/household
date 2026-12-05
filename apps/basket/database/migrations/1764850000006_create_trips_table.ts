import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'trips'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('title').nullable()
      table
        .integer('store_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('stores')
        .onDelete('SET NULL')
      table
        .integer('shopping_list_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('shopping_lists')
        .onDelete('SET NULL')
      table.date('date').notNullable()
      // shared/statuses.ts TRIP_STATUSES
      table.string('status').notNullable().defaultTo('open')
      table.float('total_amount').nullable()
      table.string('currency', 3).notNullable().defaultTo('EUR')
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['date'])
      table.index(['status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

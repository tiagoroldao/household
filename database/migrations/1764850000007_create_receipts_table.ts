import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'receipts'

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
      // File name inside STORAGE_PATH/receipts
      table.string('file_name').notNullable()
      table.string('mime').notNullable()
      // shared/statuses.ts RECEIPT_STATUSES
      table.string('status').notNullable().defaultTo('to_parse')
      table.text('parse_notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

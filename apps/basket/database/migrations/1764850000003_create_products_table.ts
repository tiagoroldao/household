import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'products'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // Generic, readable: "Whole milk"
      table.string('name').notNullable()
      table.string('brand').nullable()
      table.string('category').nullable()
      // Package size, so prices compare per kg, per litre or per piece
      table.float('size_value').nullable()
      table.string('size_unit').nullable()
      // Receipt line texts learnt for this product (JSON array)
      table.json('aliases').notNullable().defaultTo('[]')
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

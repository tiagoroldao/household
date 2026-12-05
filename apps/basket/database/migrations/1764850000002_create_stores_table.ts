import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'stores'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // A recognisable name including the branch: "Esselunga Viale Piave"
      table.string('name').notNullable()
      table.string('chain').nullable()
      table.string('location').nullable()
      // Names seen printed on receipts (JSON array)
      table.json('aliases').notNullable().defaultTo('[]')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

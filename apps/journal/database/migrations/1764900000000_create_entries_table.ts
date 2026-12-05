import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'entries'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // The hub's person id of who wrote it (docs/standards/household-app.md, 5.5)
      table.string('author').notNullable()
      // The member's day, YYYY-MM-DD
      table.string('day', 10).notNullable()
      table.string('title').nullable()
      table.text('body').notNullable()
      // private: the author only; household: every member
      table.string('visibility', 16).notNullable().defaultTo('private')
      // JSON arrays (text): person ids it is about, tags, hh:// links
      table.text('people').notNullable().defaultTo('[]')
      table.text('tags').notNullable().defaultTo('[]')
      table.text('links').notNullable().defaultTo('[]')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['author', 'day'])
      table.index(['day'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

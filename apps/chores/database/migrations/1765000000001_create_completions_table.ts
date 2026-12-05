import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'completions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('chore_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('chores')
        .onDelete('CASCADE')
      // Who did it: the hub's person id
      table.string('person_id').notNullable()
      // YYYY-MM-DD: the day it was done
      table.string('day', 10).notNullable()
      table.text('note').nullable()
      // Who recorded it, when it was someone else
      table.string('recorded_by').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
      table.index(['chore_id', 'day'])
      table.index(['person_id', 'day'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

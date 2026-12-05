import { BaseSchema } from '@adonisjs/lucid/schema'

/** A chore's tags, normalised (shared/tags.ts), each once per chore */
export default class extends BaseSchema {
  protected tableName = 'chore_tags'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table
        .integer('chore_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('chores')
        .onDelete('CASCADE')
      table.string('tag', 40).notNullable()
      table.primary(['chore_id', 'tag'])
      table.index(['tag'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

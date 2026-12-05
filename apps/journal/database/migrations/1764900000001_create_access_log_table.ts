import { BaseSchema } from '@adonisjs/lucid/schema'

/** Every MCP call, read or write: a private app logs them (standard, 5.4) */
export default class extends BaseSchema {
  protected tableName = 'access_log'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      // The account (token sub), its person id, and the OAuth client
      table.string('actor_sub').notNullable()
      table.string('person_id').nullable()
      table.string('client_id').nullable()
      table.string('tool').notNullable()
      table.boolean('write').notNullable()
      // JSON object: the arguments, with entry titles and bodies left out
      table.text('args').notNullable().defaultTo('{}')
      table.timestamp('created_at').notNullable()
      table.index(['person_id', 'created_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

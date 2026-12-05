import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Members sign in through the household hub now (docs/adr/0002 at the repository root): Basket
 * keeps no accounts or tokens of its own. Nothing references these tables,
 * so dropping them rebuilds nothing. Down recreates them empty.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.dropTable('auth_access_tokens')
    this.schema.dropTable('users')
  }

  async down() {
    this.schema.createTable('users', (table) => {
      table.increments('id').notNullable()
      table.string('full_name').nullable()
      table.string('email', 254).notNullable().unique()
      table.string('password').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    this.schema.createTable('auth_access_tokens', (table) => {
      table.increments('id')
      table
        .integer('tokenable_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.string('type').notNullable()
      table.string('name').nullable()
      table.string('hash').notNullable()
      table.text('abilities').notNullable()
      table.timestamp('created_at')
      table.timestamp('updated_at')
      table.timestamp('last_used_at').nullable()
      table.timestamp('expires_at').nullable()
    })
  }
}

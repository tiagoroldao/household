import { BaseSchema } from '@adonisjs/lucid/schema'

/** Tokens a member makes for clients that can't do OAuth (`hhp_…`) */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('personal_access_tokens', (table) => {
      table.increments('id')
      table.integer('account_id').notNullable().references('accounts.id').onDelete('CASCADE')
      table.string('name').notNullable()
      // SHA-256 of the token; the token itself is shown once
      table.string('token_hash').notNullable().unique()
      table.string('hint').notNullable()
      // JSON array: 'basket:read', 'journal:write', 'hub:read'…
      table.text('scopes').notNullable()
      table.timestamp('last_used_at').nullable()
      table.timestamp('expires_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable('personal_access_tokens')
  }
}

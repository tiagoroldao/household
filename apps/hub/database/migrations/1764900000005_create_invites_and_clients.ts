import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Private use: nobody signs up and no client registers itself. People join
 * through an admin's invite (the first admin through one made at first
 * boot); MCP clients are registered by an admin (docs/adr/0002).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('invites', (table) => {
      table.increments('id')
      // SHA-256 of the token; the link is shown once
      table.string('token_hash').notNullable().unique()
      // An existing person who gets an account, or null to add a new one
      table.string('person_id').nullable().references('people.id').onDelete('CASCADE')
      table.string('name').nullable()
      table.string('email', 254).nullable()
      table.boolean('is_admin').notNullable().defaultTo(false)
      // Null for the first-boot invite
      table.integer('created_by').nullable().references('accounts.id').onDelete('SET NULL')
      table.timestamp('expires_at').notNullable()
      table.timestamp('used_at').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('clients', (table) => {
      // The OAuth client id
      table.string('id').primary()
      table.string('name').notNullable()
      // JSON array
      table.text('redirect_uris').notNullable()
      // client_secret_basic, client_secret_post, or none (public, PKCE only)
      table.string('auth_method').notNullable()
      // Encrypted with APP_KEY; null for public clients
      table.text('client_secret').nullable()
      table.integer('created_by').nullable().references('accounts.id').onDelete('SET NULL')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable('clients')
    this.schema.dropTable('invites')
  }
}

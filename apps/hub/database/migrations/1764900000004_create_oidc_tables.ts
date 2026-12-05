import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * oidc-provider's storage (app/oidc/adapter.ts): sessions, grants, codes,
 * refresh tokens, registered clients…; and the hub's signing keys.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('oidc_payloads', (table) => {
      table.string('id').notNullable()
      table.string('type').notNullable()
      table.text('payload').notNullable()
      table.string('grant_id').nullable().index()
      table.string('user_code').nullable().index()
      table.string('uid').nullable().index()
      table.string('account_id').nullable().index()
      table.timestamp('expires_at').nullable()
      table.timestamp('consumed_at').nullable()
      table.primary(['id', 'type'])
    })

    this.schema.createTable('signing_keys', (table) => {
      table.increments('id')
      // A private JWK set (JSON)
      table.text('jwks').notNullable()
      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable('signing_keys')
    this.schema.dropTable('oidc_payloads')
  }
}

import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The household's apps, registered by an admin from their base URL. Each is
 * an OAuth client of the hub (its id, a secret) and a resource server.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('apps', (table) => {
      table.string('id').primary()
      table.string('name').notNullable()
      table.string('url').notNullable().unique()
      // The app's manifest as last read (JSON)
      table.text('manifest').notNullable()
      // Encrypted with APP_KEY: the hub compares it when the app signs in
      table.text('client_secret').notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable('apps')
  }
}

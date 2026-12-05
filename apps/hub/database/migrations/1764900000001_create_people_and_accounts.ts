import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * People are everyone in the household, children included; an account is
 * a person who signs in (docs/standards/household-app.md).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('people', (table) => {
      table.string('id').primary()
      table.string('name').notNullable()
      table.boolean('is_child').notNullable().defaultTo(false)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('accounts', (table) => {
      table.increments('id')
      table.string('person_id').notNullable().unique().references('people.id').onDelete('CASCADE')
      table.string('email', 254).notNullable().unique()
      table.string('password').notNullable()
      table.boolean('is_admin').notNullable().defaultTo(false)
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable('accounts')
    this.schema.dropTable('people')
  }
}

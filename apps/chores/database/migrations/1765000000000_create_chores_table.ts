import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'chores'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('title').notNullable()
      table.text('notes').nullable()
      // The hub's person id it is assigned to; null: anyone (docs/standards/household-app.md, 5.5)
      table.string('assignee').nullable()
      // JSON: a Schedule (shared/schedules.ts)
      table.text('schedule').notNullable()
      // YYYY-MM-DD; null once a once chore is done
      table.string('next_due', 10).nullable().index()
      table.timestamp('archived_at').nullable()
      table.string('created_by').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

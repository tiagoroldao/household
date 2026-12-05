import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Categories, a managed list; a chore is in at most one. The column on
 * chores is added with plain ALTER TABLE: knex would rebuild chores for a
 * foreign key, and the rebuild would delete their completions
 * (CODING_STANDARDS.md). Deleting a category leaves its chores uncategorised.
 */
export default class extends BaseSchema {
  protected tableName = 'categories'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name', 60).notNullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    // Unique whatever the case: "Garden" and "garden" are one category
    this.schema.raw(
      'CREATE UNIQUE INDEX categories_name_unique ON categories (name COLLATE NOCASE)'
    )
    this.schema.raw(
      'ALTER TABLE chores ADD COLUMN category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL'
    )
    this.schema.raw('CREATE INDEX chores_category_id_index ON chores (category_id)')
  }

  async down() {
    this.schema.raw('DROP INDEX chores_category_id_index')
    this.schema.raw('ALTER TABLE chores DROP COLUMN category_id')
    this.schema.dropTable(this.tableName)
  }
}

import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * How many days before its due day a chore needs attention; 0: on the due
 * day. Plain ALTER TABLE: completions references chores, and a rebuild
 * with foreign keys on would delete them (CODING_STANDARDS.md).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.raw('ALTER TABLE chores ADD COLUMN notice_days INTEGER NOT NULL DEFAULT 0')
  }

  async down() {
    this.schema.raw('ALTER TABLE chores DROP COLUMN notice_days')
  }
}

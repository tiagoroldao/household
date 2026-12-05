import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * The day a chore was last done before Chores knew of it (given when it is
 * created or edited, no completion: who did it isn't known). A completion
 * on a later day takes over. A plain ADD COLUMN: completions reference
 * chores, so the table must not be rebuilt (CODING_STANDARDS.md).
 */
export default class extends BaseSchema {
  async up() {
    this.schema.raw('ALTER TABLE chores ADD COLUMN last_done TEXT')
  }

  async down() {
    this.schema.raw('ALTER TABLE chores DROP COLUMN last_done')
  }
}

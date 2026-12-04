import { DateTime } from 'luxon'
import { BaseSchema } from '@adonisjs/lucid/schema'
import { normalize } from '#shared/matching'

/**
 * Chains as records: a store's chain was a free text. A chain holds the
 * notes on how its receipts print things, and scopes receipt names
 * (docs/adr/0004-receipt-names-by-chain.md).
 */
export default class extends BaseSchema {
  /**
   * SQLite rebuilds a table to add or drop a foreign key column, and
   * rebuilding `stores` with foreign keys on would null every trip's store.
   * Columns are added and dropped with plain ALTER TABLE, and foreign keys
   * are switched off where a rebuild can't be avoided: outside a
   * transaction, or the pragma does nothing.
   */
  static disableTransactions = true

  async up() {
    this.schema.createTable('chains', (table) => {
      table.increments('id')
      table.string('name').notNullable()
      // How this chain's receipts print things, for the LLM reading them
      table.text('notes').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.defer(async (db) => {
      await db.rawQuery(
        'ALTER TABLE stores ADD COLUMN chain_id INTEGER NULL REFERENCES chains(id) ON DELETE SET NULL'
      )
      // One chain per distinct chain text, spaces and case ignored
      const stores: { id: number; chain: string | null }[] = await db
        .from('stores')
        .select('id', 'chain')
      const chainIds = new Map<string, number>()
      const now = DateTime.now().toFormat('yyyy-LL-dd HH:mm:ss')
      for (const store of stores) {
        const name = store.chain?.trim()
        if (!name) continue
        const key = normalize(name)
        if (!chainIds.has(key)) {
          const [chainId] = await db
            .table('chains')
            .insert({ name, created_at: now, updated_at: now })
          chainIds.set(key, chainId)
        }
        await db
          .from('stores')
          .where('id', store.id)
          .update({ chain_id: chainIds.get(key) })
      }
      await db.rawQuery('ALTER TABLE stores DROP COLUMN chain')
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery('ALTER TABLE stores ADD COLUMN chain VARCHAR(255) NULL')
      await db.rawQuery(
        'UPDATE stores SET chain = (SELECT name FROM chains WHERE chains.id = stores.chain_id)'
      )
      // A foreign key column can only go with a rebuild
      await db.rawQuery('PRAGMA foreign_keys = OFF')
      await db.schema.alterTable('stores', (table) => {
        table.dropForeign(['chain_id'])
        table.dropColumn('chain_id')
      })
      await db.rawQuery('PRAGMA foreign_keys = ON')
    })
    this.schema.dropTable('chains')
  }
}

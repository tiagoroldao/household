import { DateTime } from 'luxon'
import { BaseSchema } from '@adonisjs/lucid/schema'
import { normalize } from '#shared/matching'

/**
 * Receipt names: what a line printed on a chain's receipts means. A text is
 * known once per scope (`chain:<id>`, or `store:<id>` for a store with no
 * chain). See docs/adr/0004-receipt-names-by-chain.md.
 */
export default class extends BaseSchema {
  protected tableName = 'receipt_names'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('scope').notNullable()
      // The chain, or the store itself when it has no chain
      table
        .integer('chain_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('chains')
        .onDelete('CASCADE')
      table
        .integer('store_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('stores')
        .onDelete('CASCADE')
      // As printed, and normalised for matching (shared/matching.ts)
      table.string('text').notNullable()
      table.string('text_key').notNullable()
      table
        .integer('product_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('products')
        .onDelete('CASCADE')
      // What the receipt doesn't say: "XXL = size 7"
      table.text('note').nullable()
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['scope', 'text_key'])
      table.index(['product_id'])
    })

    // Learn from the receipts saved so far; the latest purchase wins
    this.defer(async (db) => {
      const rows: {
        raw_text: string
        product_id: number
        store_id: number
        chain_id: number | null
      }[] = await db
        .from('purchases')
        .join('trips', 'trips.id', 'purchases.trip_id')
        .join('stores', 'stores.id', 'trips.store_id')
        .whereNotNull('purchases.product_id')
        .whereNotNull('purchases.raw_text')
        .orderBy('purchases.id')
        .select(
          'purchases.raw_text',
          'purchases.product_id',
          'stores.id as store_id',
          'stores.chain_id'
        )
      const byKey = new Map<string, object>()
      // As Lucid writes timestamps on SQLite (a Date would be stored as a number)
      const now = DateTime.now().toFormat('yyyy-LL-dd HH:mm:ss')
      for (const r of rows) {
        const textKey = normalize(r.raw_text)
        if (!textKey) continue
        const scope = r.chain_id ? `chain:${r.chain_id}` : `store:${r.store_id}`
        byKey.set(`${scope}|${textKey}`, {
          scope,
          chain_id: r.chain_id,
          store_id: r.chain_id ? null : r.store_id,
          text: r.raw_text,
          text_key: textKey,
          product_id: r.product_id,
          created_at: now,
          updated_at: now,
        })
      }
      if (byKey.size) await db.table(this.tableName).multiInsert([...byKey.values()])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

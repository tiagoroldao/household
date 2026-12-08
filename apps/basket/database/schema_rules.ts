import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * Overrides for the generated `database/schema.ts`. JSON columns are
 * typed here; the models add the (de)serialisation (app/models/*.ts).
 */
export default {
  columns: {
    aliases: { tsType: 'string[]', decorators: [{ name: '@column' }] },
    own_brands: { tsType: 'string[]', decorators: [{ name: '@column' }] },
    product_ids: { tsType: 'number[]', decorators: [{ name: '@column' }] },
    list_item_ids: { tsType: 'number[]', decorators: [{ name: '@column' }] },
    into_before: {
      tsType: '{ brandMatters: boolean | null; notes: string | null }',
      decorators: [{ name: '@column' }],
    },
    into_after: {
      tsType: '{ brandMatters: boolean | null; notes: string | null }',
      decorators: [{ name: '@column' }],
    },
  },
} satisfies SchemaRules

import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * Overrides for the generated `database/schema.ts`. JSON columns are
 * typed here; the models add the (de)serialisation (app/models/*.ts).
 */
export default {
  columns: {
    people: { tsType: 'string[]', decorators: [{ name: '@column' }] },
    tags: { tsType: 'string[]', decorators: [{ name: '@column' }] },
    links: { tsType: 'string[]', decorators: [{ name: '@column' }] },
    data: { tsType: 'Record<string, string | number>', decorators: [{ name: '@column' }] },
  },
} satisfies SchemaRules

import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * Overrides for the generated `database/schema.ts`. JSON columns are
 * typed here; the models add the (de)serialisation (app/models/*.ts).
 */
export default {
  tables: {
    clients: {
      columns: { redirect_uris: { tsType: 'string[]', decorators: [{ name: '@column' }] } },
    },
    personal_access_tokens: {
      columns: { scopes: { tsType: 'string[]', decorators: [{ name: '@column' }] } },
    },
  },
} satisfies SchemaRules

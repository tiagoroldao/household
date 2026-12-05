import { type SchemaRules } from '@adonisjs/lucid/types/schema_generator'

/**
 * Overrides for the generated `database/schema.ts`. JSON columns are
 * typed here; the models add the (de)serialisation (app/models/*.ts).
 */
export default {
  tables: {
    chores: {
      columns: {
        schedule: {
          tsType: 'Schedule',
          decorators: [{ name: '@column' }],
          imports: [{ source: '#shared/schedules', typeImports: ['Schedule'] }],
        },
      },
    },
  },
} satisfies SchemaRules

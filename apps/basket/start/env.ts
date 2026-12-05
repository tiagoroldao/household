/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'

export default await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  // Public base URL: the app's OAuth resource and the base of its links
  APP_URL: Env.schema.string({ format: 'url', tld: false }),

  // Household (docs/standards/household-app.md): the app's id and secret
  // from registering it in the hub, and the hub's public URL
  HOUSEHOLD_APP_ID: Env.schema.string(),
  HUB_URL: Env.schema.string({ format: 'url', tld: false }),
  // Empty until the app is registered in the hub: it then shows what to do
  HUB_CLIENT_SECRET: Env.schema.secret.optional(),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database: path of the SQLite file, relative to the app root or absolute
  DB_DATABASE: Env.schema.string(),

  // Receipt photos: folder, relative to the app root or absolute
  STORAGE_PATH: Env.schema.string.optional(),
})

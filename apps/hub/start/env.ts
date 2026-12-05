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

const env = await Env.create(new URL('../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // App
  APP_KEY: Env.schema.secret(),
  // Public base URL: the OpenID issuer, so it must never change once apps use it
  APP_URL: Env.schema.string({ format: 'url', tld: false }),
  // What the household calls itself (discovery, sign-in page)
  HOUSEHOLD_NAME: Env.schema.string.optional(),
  // The first admin's email, filled in on the first-boot invite (optional)
  HUB_ADMIN_EMAIL: Env.schema.string.optional({ format: 'email' }),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database: path of the SQLite file, relative to the app root or absolute
  DB_DATABASE: Env.schema.string(),
})

// The hub is also a resource server (its MCP server), through the kit
process.env.HOUSEHOLD_APP_ID = 'hub'
process.env.HUB_URL = env.get('APP_URL')

export default env

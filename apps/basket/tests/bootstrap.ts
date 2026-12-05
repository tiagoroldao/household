import fs from 'node:fs/promises'
import { assert } from '@japa/assert'
import { apiClient } from '@japa/api-client'
import app from '@adonisjs/core/services/app'
import type { Config } from '@japa/runner/types'
import { pluginAdonisJS } from '@japa/plugin-adonisjs'
import { dbAssertions } from '@adonisjs/lucid/plugins/db'
import testUtils from '@adonisjs/core/services/test_utils'
import { sessionApiClient } from '@adonisjs/session/plugins/api_client'
import { inertiaApiClient } from '@adonisjs/inertia/plugins/api_client'
import { shieldApiClient } from '@adonisjs/shield/plugins/api_client'
import { fakeHub } from '@household/kit/testing'
import { receiptsDir } from '#services/receipt_images'

/**
 * This file is imported by the "bin/test.ts" entrypoint file.
 * The test database and storage are set in .env.test.
 */

export const plugins: Config['plugins'] = [
  assert(),
  pluginAdonisJS(app),
  dbAssertions(app),
  apiClient(),
  sessionApiClient(app),
  inertiaApiClient(app),
  shieldApiClient(),
]

export const runnerHooks: Required<Pick<Config, 'setup' | 'teardown'>> = {
  // No hub in tests: tokens are signed locally, people come from memory
  setup: [
    () =>
      fakeHub([{ id: 'person-1', name: 'Ana', isChild: false, uri: 'hh://hub/person/person-1' }]),
    () => testUtils.db().migrate(),
  ],
  teardown: [() => fs.rm(receiptsDir(), { recursive: true, force: true })],
}

export const configureSuite: Config['configureSuite'] = (suite) => {
  if (['functional', 'e2e'].includes(suite.name)) {
    return suite.setup(() => testUtils.httpServer().start())
  }
}

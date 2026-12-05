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

/**
 * This file is imported by the "bin/test.ts" entrypoint file.
 * The test database is set in .env.test. There is no hub: tokens are
 * signed locally and people come from memory (fakeHub).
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
  setup: [
    () =>
      fakeHub([
        { id: 'person-1', name: 'Test Member', isChild: false, uri: 'hh://hub/person/person-1' },
        { id: 'person-2', name: 'Other Member', isChild: false, uri: 'hh://hub/person/person-2' },
        { id: 'person-3', name: 'Child', isChild: true, uri: 'hh://hub/person/person-3' },
      ]),
    () => testUtils.db().migrate(),
  ],
  teardown: [],
}

export const configureSuite: Config['configureSuite'] = (suite) => {
  if (['functional', 'e2e'].includes(suite.name)) {
    return suite.setup(() => testUtils.httpServer().start())
  }
}

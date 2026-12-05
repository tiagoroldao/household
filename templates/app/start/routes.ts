/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| Pages are Inertia, for signed-in members. householdRoutes adds what the
| household standard asks of every app: manifest, MCP, link summaries and
| sign-in through the hub.
|
*/

import router from '@adonisjs/core/services/router'
import { householdRoutes } from '@household/kit/adonis'
import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import { household } from '#app/household'

router.get('/healthz', () => ({ ok: true })).as('health')

householdRoutes(router, household)

router
  .group(() => {
    router.get('/', [controllers.Items, 'index']).as('items.index')
    router.post('items', [controllers.Items, 'store']).as('items.store')
    router.get('items/:id', [controllers.Items, 'show']).as('items.show')
    router.delete('items/:id', [controllers.Items, 'destroy']).as('items.destroy')
  })
  .use(middleware.member())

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
    router.get('/', [controllers.Entries, 'index']).as('entries.index')
    router.get('entries/new', [controllers.Entries, 'create']).as('entries.create')
    router.post('entries', [controllers.Entries, 'store']).as('entries.store')
    router.get('entries/:id', [controllers.Entries, 'show']).as('entries.show')
    router.get('entries/:id/edit', [controllers.Entries, 'edit']).as('entries.edit')
    router.put('entries/:id', [controllers.Entries, 'update']).as('entries.update')
    router.delete('entries/:id', [controllers.Entries, 'destroy']).as('entries.destroy')
    router.get('threads', [controllers.Threads, 'index']).as('threads.index')
    router.get('threads/new', [controllers.Threads, 'create']).as('threads.create')
    router.post('threads', [controllers.Threads, 'store']).as('threads.store')
    router.get('threads/:id', [controllers.Threads, 'show']).as('threads.show')
    router.put('threads/:id', [controllers.Threads, 'update']).as('threads.update')
    router.delete('threads/:id', [controllers.Threads, 'destroy']).as('threads.destroy')
    router.get('access-log', [controllers.AccessLog, 'index']).as('access_log.index')
  })
  .use(middleware.member())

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
    router.get('/', [controllers.Chores, 'today']).as('chores.today')
    router.get('chores', [controllers.Chores, 'index']).as('chores.index')
    router.get('chores/new', [controllers.Chores, 'create']).as('chores.create')
    router.post('chores', [controllers.Chores, 'store']).as('chores.store')
    router.get('chores/:id', [controllers.Chores, 'show']).as('chores.show')
    router.get('chores/:id/edit', [controllers.Chores, 'edit']).as('chores.edit')
    router.put('chores/:id', [controllers.Chores, 'update']).as('chores.update')
    router.post('chores/:id/complete', [controllers.Chores, 'complete']).as('chores.complete')
    router.post('chores/:id/skip', [controllers.Chores, 'skip']).as('chores.skip')
    router.post('chores/:id/archive', [controllers.Chores, 'archive']).as('chores.archive')
    router.delete('chores/:id', [controllers.Chores, 'destroy']).as('chores.destroy')
    router.get('categories', [controllers.Categories, 'index']).as('categories.index')
    router.post('categories', [controllers.Categories, 'store']).as('categories.store')
    router.put('categories/:id', [controllers.Categories, 'update']).as('categories.update')
    router.delete('categories/:id', [controllers.Categories, 'destroy']).as('categories.destroy')
  })
  .where('id', router.matchers.number())
  .use(middleware.member())

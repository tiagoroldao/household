/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| The hub's pages, its API for apps, and its MCP server. OpenID Connect
| (/oidc/*, discovery) is served by oidc-provider before these
| (app/oidc/mount.ts).
|
*/

import router from '@adonisjs/core/services/router'
import { householdRoutes } from '@household/kit/adonis'
import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import { household } from '#app/household'

router.get('/healthz', () => ({ ok: true })).as('health')

// ---------- for apps and programs ----------
router.get('/.well-known/household.json', [controllers.Api, 'discovery']).as('discovery')
router.post('/api/introspect', [controllers.Api, 'introspect']).as('api.introspect')
router.get('/api/people', [controllers.Api, 'people']).as('api.people')
router.get('/api/links', [controllers.Api, 'links']).as('api.links')
router.get('/links/open', [controllers.Api, 'open']).as('links.open')
// MCP and protected resource metadata, like any app
householdRoutes(router, household, { webAuth: false, manifest: false })

// ---------- signing in ----------
router
  .group(() => {
    router.get('login', [controllers.Session, 'create']).as('session.create')
    router.post('login', [controllers.Session, 'store']).as('session.store')
    // Invite only: nobody signs up (the first admin's invite comes from the log)
    router.get('invite/:token', [controllers.Invites, 'show']).as('invites.show')
    router.post('invite/:token', [controllers.Invites, 'accept']).as('invites.accept')
  })
  .use(middleware.guest())

// OpenID Connect: the member signs in and consents
router.get('interaction/:uid', [controllers.Interactions, 'show']).as('interaction.show')
router.post('interaction/:uid/login', [controllers.Interactions, 'login']).as('interaction.login')
router
  .post('interaction/:uid/consent', [controllers.Interactions, 'consent'])
  .as('interaction.consent')
router.post('interaction/:uid/abort', [controllers.Interactions, 'abort']).as('interaction.abort')

// ---------- the hub's pages ----------
router
  .group(() => {
    router.get('/', [controllers.Home, 'index']).as('home')
    router.post('logout', [controllers.Session, 'destroy']).as('session.destroy')
    router.get('people', [controllers.People, 'index']).as('people.index')
    router.get('access', [controllers.Access, 'index']).as('access.index')
    // A client's first sign-in (no redirect URI yet): admins allow it here
    router.get('clients/:id/redirect', [controllers.Clients, 'redirect']).as('clients.redirect')
    router.post('access/tokens', [controllers.Access, 'storeToken']).as('access.tokens.store')
    router
      .delete('access/tokens/:id', [controllers.Access, 'destroyToken'])
      .as('access.tokens.destroy')
    router
      .delete('access/connections/:id', [controllers.Access, 'destroyConnection'])
      .as('access.connections.destroy')
  })
  .use(middleware.auth())

router
  .group(() => {
    router.post('people', [controllers.People, 'store']).as('people.store')
    router.get('apps', [controllers.Apps, 'index']).as('apps.index')
    router.post('apps', [controllers.Apps, 'store']).as('apps.store')
    router.post('apps/:id/refresh', [controllers.Apps, 'refresh']).as('apps.refresh')
    router.post('apps/:id/rotate', [controllers.Apps, 'rotate']).as('apps.rotate')
    router.delete('apps/:id', [controllers.Apps, 'destroy']).as('apps.destroy')
    router.post('invites', [controllers.Invites, 'store']).as('invites.store')
    router.delete('invites/:id', [controllers.Invites, 'destroy']).as('invites.destroy')
    router.get('clients', [controllers.Clients, 'index']).as('clients.index')
    router.post('clients', [controllers.Clients, 'store']).as('clients.store')
    router.put('clients/:id', [controllers.Clients, 'update']).as('clients.update')
    router
      .post('clients/:id/redirect', [controllers.Clients, 'allowRedirect'])
      .as('clients.redirect.allow')
    router.delete('clients/:id', [controllers.Clients, 'destroy']).as('clients.destroy')
  })
  .use([middleware.auth(), middleware.admin()])

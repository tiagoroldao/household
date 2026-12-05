/*
|--------------------------------------------------------------------------
| Routes
|--------------------------------------------------------------------------
|
| Pages are Inertia; the MCP endpoint is for LLM clients. Route names
| (resource.action) are what pages use: <Form route="trips.update">.
|
*/

import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.get('/healthz', () => ({ ok: true })).as('health')

// ---------- sign in, first run ----------
router
  .group(() => {
    router.get('login', [controllers.Session, 'create'])
    router.post('login', [controllers.Session, 'store'])
    router.get('setup', [controllers.Setup, 'create'])
    router.post('setup', [controllers.Setup, 'store'])
  })
  .use(middleware.guest())

// ---------- the app ----------
router
  .group(() => {
    router.post('logout', [controllers.Session, 'destroy'])
    router.get('/', [controllers.Dashboard, 'index'])

    router.post('trips', [controllers.Trips, 'store'])
    router.get('trips/:id', [controllers.Trips, 'show'])
    router.patch('trips/:id', [controllers.Trips, 'update'])
    router.delete('trips/:id', [controllers.Trips, 'destroy'])
    router.post('trips/:id/receipts', [controllers.TripReceipts, 'store'])

    router.get('receipts/:id/image', [controllers.Receipts, 'show'])
    router.post('receipts/:id/reparse', [controllers.Receipts, 'reparse'])

    router.get('lists', [controllers.ShoppingLists, 'index'])
    router.post('lists', [controllers.ShoppingLists, 'store'])
    router.get('lists/:id', [controllers.ShoppingLists, 'show'])
    router.patch('lists/:id', [controllers.ShoppingLists, 'update'])
    router.delete('lists/:id', [controllers.ShoppingLists, 'destroy'])
    router.post('lists/:id/clear-checked', [controllers.ShoppingLists, 'clearChecked'])
    router.post('lists/:id/items', [controllers.ListItems, 'store'])
    router.patch('list-items/:id', [controllers.ListItems, 'update'])
    router.delete('list-items/:id', [controllers.ListItems, 'destroy'])

    router.get('products', [controllers.Products, 'index'])
    router.get('products/search', [controllers.Products, 'search'])
    router.get('products/:id', [controllers.Products, 'show'])
    router.patch('products/:id', [controllers.Products, 'update'])
    router.post('products/:id/merge/:fromId', [controllers.Products, 'merge'])

    router.get('kinds', [controllers.Kinds, 'index'])
    router.post('kinds', [controllers.Kinds, 'store'])
    router.get('kinds/:id', [controllers.Kinds, 'show'])
    router.patch('kinds/:id', [controllers.Kinds, 'update'])

    router.get('stores', [controllers.Stores, 'index'])
    router.post('stores', [controllers.Stores, 'store'])
    router.patch('stores/:id', [controllers.Stores, 'update'])

    router.get('settings', [controllers.Settings, 'index'])
    router.post('settings/tokens', [controllers.AccessTokens, 'store'])
    router.delete('settings/tokens/:id', [controllers.AccessTokens, 'destroy'])
    router.post('settings/members', [controllers.Members, 'store'])
  })
  .use(middleware.auth())

// ---------- MCP (Streamable HTTP) ----------
router.any('mcp', [controllers.Mcp, 'handle']).use(middleware.mcpAuth())
router.any('mcp/:token', [controllers.Mcp, 'handle']).as('mcp.with_token').use(middleware.mcpAuth())

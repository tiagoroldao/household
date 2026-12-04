import type { HttpContext } from '@adonisjs/core/http'
import { listTrips } from '#services/trips'
import { recentPriceChanges } from '#services/prices'
import { listSummaries } from '#services/shopping_lists'
import { listStores } from '#services/catalogue'

/** Home: snap a receipt or start a trip, recent price changes, the trips */
export default class DashboardController {
  async index({ inertia }: HttpContext) {
    const priceChanges = await recentPriceChanges(45)
    return inertia.render('home', {
      trips: await listTrips(undefined, 50),
      priceChanges: priceChanges.slice(0, 6),
      lists: await listSummaries(),
      stores: await listStores(),
    })
  }
}

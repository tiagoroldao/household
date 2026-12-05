import type { HttpContext } from '@adonisjs/core/http'
import { createTripValidator, receiptUploadValidator, updateTripValidator } from '#validators/trip'
import { createTrip, deleteTrip, getTrip, updateTrip } from '#services/trips'
import { tripPriceReport } from '#services/prices'
import { listSummaries, getShoppingList } from '#services/shopping_lists'
import { listStores } from '#services/catalogue'
import { addReceiptPhotos } from '#services/receipt_uploads'

export default class TripsController {
  /**
   * A new Trip; with photos attached ("Snap a receipt"), they are queued
   * for the LLM, which fills in the store, date and lines later.
   */
  async store({ request, response }: HttpContext) {
    const data = await request.validateUsing(createTripValidator)
    const photos = request.files('photos')
    const { photos: valid } = photos.length
      ? await request.validateUsing(receiptUploadValidator)
      : { photos: [] }
    const trip = await createTrip(data)
    await addReceiptPhotos(trip.id, valid)
    response.redirect().toRoute('trips.show', { id: trip.id })
  }

  async show({ inertia, params }: HttpContext) {
    const trip = await getTrip(params.id)
    return inertia.render('trips/show', {
      trip,
      report: trip.purchases.length ? await tripPriceReport(trip.id) : null,
      shoppingList: trip.shoppingListId ? await getShoppingList(trip.shoppingListId) : null,
      stores: await listStores(),
      lists: await listSummaries(),
    })
  }

  async update({ request, params, response }: HttpContext) {
    await updateTrip(params.id, await request.validateUsing(updateTripValidator))
    response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await deleteTrip(params.id)
    session.flash('success', 'Trip deleted')
    response.redirect().toRoute('dashboard.index')
  }
}

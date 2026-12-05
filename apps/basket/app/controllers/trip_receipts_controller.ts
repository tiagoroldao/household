import type { HttpContext } from '@adonisjs/core/http'
import { receiptUploadValidator } from '#validators/trip'
import { getTrip } from '#services/trips'
import { addReceiptPhotos } from '#services/receipt_uploads'

/** Receipt photos added to an existing Trip */
export default class TripReceiptsController {
  async store({ request, params, response }: HttpContext) {
    const trip = await getTrip(params.id)
    const { photos } = await request.validateUsing(receiptUploadValidator)
    await addReceiptPhotos(trip.id, photos)
    response.redirect().back()
  }
}

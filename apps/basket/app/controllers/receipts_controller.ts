import type { HttpContext } from '@adonisjs/core/http'
import { getReceipt, setReceiptStatus } from '#services/trips'
import { receiptPath } from '#services/receipt_images'

export default class ReceiptsController {
  /** The stored photo */
  async show({ params, response }: HttpContext) {
    const receipt = await getReceipt(params.id)
    response.header('Cache-Control', 'private, max-age=86400')
    response.type(receipt.mime)
    response.download(receiptPath(receipt.fileName))
  }

  /** Queue a receipt for the LLM again */
  async reparse({ params, response }: HttpContext) {
    await setReceiptStatus(params.id, 'to_parse')
    response.redirect().back()
  }
}

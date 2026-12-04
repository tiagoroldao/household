import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { storeUpload } from '#services/receipt_images'
import { addReceipt } from '#services/trips'

/** Store uploaded receipt photos on a Trip, queueing them for the LLM */
export async function addReceiptPhotos(tripId: number, photos: MultipartFile[]) {
  for (const photo of photos) {
    if (!photo.tmpPath) continue
    const stored = await storeUpload(photo.tmpPath)
    await addReceipt(tripId, stored.fileName, stored.mime)
  }
}

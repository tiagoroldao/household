import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import sharp from 'sharp'
import env from '#start/env'
import app from '@adonisjs/core/services/app'

/**
 * Receipt photos on disk, in `STORAGE_PATH/receipts`. Uploads are
 * normalised to JPEG; for an LLM, tall receipts are cut into overlapping
 * slices so the small print stays readable after the model downscales them.
 */

export function receiptsDir() {
  return path.resolve(app.makePath(), env.get('STORAGE_PATH') ?? 'storage', 'receipts')
}

export function receiptPath(fileName: string) {
  return path.join(receiptsDir(), path.basename(fileName))
}

/** Store an uploaded photo: rotated per EXIF, size capped, re-encoded as JPEG */
export async function storeUpload(
  input: Buffer | string
): Promise<{ fileName: string; mime: string }> {
  await fs.mkdir(receiptsDir(), { recursive: true })
  const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`
  await sharp(input)
    .rotate()
    .resize({ width: 2400, height: 6000, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toFile(receiptPath(fileName))
  return { fileName, mime: 'image/jpeg' }
}

export async function deleteReceiptFile(fileName: string) {
  await fs.rm(receiptPath(fileName), { force: true })
}

export interface ReceiptSlice {
  data: string
  mimeType: 'image/jpeg'
  label: string
}

/**
 * A receipt prepared for a vision model: one image, or, when the photo is
 * more than twice as tall as wide, up to `maxSegments` overlapping slices
 * from top to bottom.
 */
export async function receiptForLLM(
  fileName: string,
  opts: { rotate?: number; maxSegments?: number } = {}
): Promise<ReceiptSlice[]> {
  let image = sharp(await fs.readFile(receiptPath(fileName))).rotate()
  if (opts.rotate) image = sharp(await image.rotate(opts.rotate).toBuffer())
  const base = await image.toBuffer()
  const { width = 1, height = 1 } = await sharp(base).metadata()
  const segments = sliceCount(width, height, opts.maxSegments ?? 4)
  const segmentHeight = Math.ceil(height / segments)
  const overlap = segments > 1 ? Math.round(segmentHeight * 0.06) : 0
  const out: ReceiptSlice[] = []
  for (let i = 0; i < segments; i++) {
    const top = Math.max(0, i * segmentHeight - overlap)
    const h = Math.min(height - top, segmentHeight + overlap * 2)
    const part = await sharp(base)
      .extract({ left: 0, top, width, height: h })
      .resize({ width: 1568, height: 1568, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer()
    out.push({
      data: part.toString('base64'),
      mimeType: 'image/jpeg',
      label: `part ${i + 1}/${segments}`,
    })
  }
  return out
}

/** How many slices a photo of this size is cut into */
export function sliceCount(width: number, height: number, maxSegments = 4) {
  const ratio = height / width
  return ratio > 2 ? Math.min(maxSegments, Math.ceil(ratio / 1.6)) : 1
}

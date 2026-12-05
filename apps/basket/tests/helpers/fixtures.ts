import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import app from '@adonisjs/core/services/app'
import { accessToken } from '@household/kit/testing'

/**
 * Data for tests. Each functional group truncates the database first
 * (`group.each.setup(() => testUtils.db().truncate())`).
 */

/** A hub access token for Basket, as an MCP client gets it */
export async function memberWithToken(scopes?: string[]) {
  return { token: await accessToken(scopes ? { scopes } : {}) }
}

/**
 * A receipt-like JPEG on disk: white, `height` tall, so tall ones are
 * sliced for the LLM.
 */
export async function receiptPhoto(width = 400, height = 1400) {
  const file = app.tmpPath(`fixture-${width}x${height}.jpg`)
  await fs.mkdir(path.dirname(file), { recursive: true })
  await sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
    .jpeg()
    .toFile(file)
  return file
}

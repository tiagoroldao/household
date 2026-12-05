import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import app from '@adonisjs/core/services/app'
import User from '#models/user'

/**
 * Data for tests. Each functional group truncates the database first
 * (`group.each.setup(() => testUtils.db().truncate())`).
 */

let n = 0

export async function createMember(fields: Partial<{ email: string; fullName: string }> = {}) {
  n++
  return User.create({
    email: fields.email ?? `member${n}@basket.test`,
    fullName: fields.fullName ?? `Member ${n}`,
    password: 'password123',
  })
}

/** A member and an MCP access token of theirs */
export async function memberWithToken() {
  const user = await createMember()
  const token = await User.accessTokens.create(user, ['*'], { name: 'test' })
  return { user, token: token.value!.release() }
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

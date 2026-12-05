/*
|--------------------------------------------------------------------------
| First boot
|--------------------------------------------------------------------------
|
| A hub without accounts prints, when its server starts, a one-time link to make the first admin.
| Nobody can sign up: everyone else joins through an admin's invite.
|
*/

import logger from '@adonisjs/core/services/logger'
import { firstBootInvite } from '#services/invites'

/** Called by bin/server.ts once the HTTP server is up */
export async function announceFirstBoot() {
  try {
    const invite = await firstBootInvite()
    if (invite) {
      logger.warn(
        `No accounts yet. Make the first admin, within 24 hours, at:\n\n    ${invite.url}\n\n(restart for a new link)`
      )
    }
  } catch (error) {
    // Before the first migration: nothing to do yet
    logger.warn(
      `First boot check skipped: ${(error as Error).message}. Run node ace migration:run.`
    )
  }
}

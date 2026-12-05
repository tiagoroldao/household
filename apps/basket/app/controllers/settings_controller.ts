import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import { householdConfig } from '@household/kit'
import { spendingSummary } from '#services/prices'

/** "More": stores, spending, connecting an AI assistant, the household */
export default class SettingsController {
  async index({ inertia }: HttpContext) {
    const { appUrl } = householdConfig()
    return inertia.render('settings/index', {
      spending: await spendingSummary(DateTime.now().minus({ days: 90 }).toISODate()),
      mcpUrl: `${appUrl}/mcp`,
    })
  }
}

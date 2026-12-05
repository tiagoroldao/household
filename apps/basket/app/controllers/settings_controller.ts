import { DateTime } from 'luxon'
import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { memberView } from '#services/views'
import { spendingSummary } from '#services/prices'
import type { AccessTokenView } from '#shared/views'

/** "More": spending, MCP connection and tokens, household members */
export default class SettingsController {
  async index({ inertia, auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const tokens = await User.accessTokens.all(user)
    const members = await User.query().orderBy('id')
    return inertia.render('settings/index', {
      spending: await spendingSummary(DateTime.now().minus({ days: 90 }).toISODate()),
      mcpUrl: `${request.completeUrl().replace(/\/settings.*$/, '')}/mcp`,
      tokens: tokens.map((t): AccessTokenView => ({
        id: Number(t.identifier),
        name: t.name,
        createdAt: t.createdAt?.toISOString() ?? null,
        lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
      })),
      members: members.map(memberView),
    })
  }
}

import type { HttpContext } from '@adonisjs/core/http'
import { listCalls } from '#services/access_log'

export default class AccessLogController {
  /** The MCP calls made for the signed-in member */
  async index({ inertia, actor }: HttpContext) {
    return inertia.render('access_log/index', { calls: await listCalls(actor!) })
  }
}

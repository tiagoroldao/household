import type { HttpContext } from '@adonisjs/core/http'
import { listApps } from '#services/apps'
import env from '#start/env'

export default class HomeController {
  async index({ inertia }: HttpContext) {
    return inertia.render('home', {
      apps: await listApps(),
      hubMcpUrl: `${env.get('APP_URL')}/mcp`,
    })
  }
}

import type { HttpContext } from '@adonisjs/core/http'
import { listApps } from '#services/apps'

export default class HomeController {
  async index({ inertia }: HttpContext) {
    return inertia.render('home', { apps: await listApps() })
  }
}

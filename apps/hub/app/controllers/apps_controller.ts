import type { HttpContext } from '@adonisjs/core/http'
import App from '#models/app'
import { listApps, refreshManifest, registerApp, rotateSecret } from '#services/apps'
import { appValidator } from '#validators/account'

/** The app registry, for admins */
export default class AppsController {
  async index({ inertia }: HttpContext) {
    return inertia.render('apps/index', { apps: await listApps() })
  }

  async store({ request, response, session }: HttpContext) {
    const { url } = await request.validateUsing(appValidator)
    try {
      const { app, secret } = await registerApp(url)
      session.flash('success', `Added ${app.name}`)
      session.flash('secret', {
        label: `HUB_CLIENT_SECRET for ${app.name} (HOUSEHOLD_APP_ID=${app.id})`,
        value: secret,
      })
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  async refresh({ params, response, session }: HttpContext) {
    try {
      const app = await refreshManifest(await App.findOrFail(params.id))
      session.flash('success', `Read ${app.name}'s manifest again`)
    } catch (error) {
      session.flash('error', (error as Error).message)
    }
    return response.redirect().back()
  }

  async rotate({ params, response, session }: HttpContext) {
    const app = await App.findOrFail(params.id)
    session.flash('secret', {
      label: `New HUB_CLIENT_SECRET for ${app.name}`,
      value: await rotateSecret(app),
    })
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    const app = await App.findOrFail(params.id)
    await app.delete()
    session.flash('success', `Removed ${app.name}`)
    return response.redirect().back()
  }
}

import User from '#models/user'
import { memberValidator } from '#validators/account'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * First run: creates the first household member, then is closed for good
 * (later members are added from Settings).
 */
export default class SetupController {
  async create({ inertia, response }: HttpContext) {
    if (await User.first()) return response.redirect().toRoute('session.create')
    return inertia.render('auth/setup', {})
  }

  async store({ request, auth, response }: HttpContext) {
    if (await User.first()) return response.redirect().toRoute('session.create')
    const { fullName, email, password } = await request.validateUsing(memberValidator)
    const user = await User.create({ fullName, email, password })
    await auth.use('web').login(user)
    response.redirect().toRoute('dashboard.index')
  }
}

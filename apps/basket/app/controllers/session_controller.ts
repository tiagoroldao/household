import User from '#models/user'
import { loginValidator } from '#validators/account'
import type { HttpContext } from '@adonisjs/core/http'

export default class SessionController {
  async create({ inertia, response }: HttpContext) {
    // A fresh install has no member yet: create the first one
    if (!(await User.first())) return response.redirect().toRoute('setup.create')
    return inertia.render('auth/login', {})
  }

  async store({ request, auth, response }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)
    const user = await User.verifyCredentials(email, password)
    await auth.use('web').login(user)
    response.redirect().toRoute('dashboard.index')
  }

  async destroy({ auth, response }: HttpContext) {
    await auth.use('web').logout()
    response.redirect().toRoute('session.create')
  }
}

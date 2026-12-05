import type { HttpContext } from '@adonisjs/core/http'
import Account from '#models/account'
import { loginValidator } from '#validators/account'

export default class SessionController {
  async create({ inertia }: HttpContext) {
    // A fresh hub: the first admin's link is in the server's log (start/first_boot.ts)
    const firstBoot = !(await Account.first())
    return inertia.render('auth/login', { interaction: null, firstBoot })
  }

  async store({ request, auth, response }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)
    const account = await Account.verifyCredentials(email, password)
    await auth.use('web').login(account)
    return response.redirect().toRoute('home')
  }

  async destroy({ auth, response }: HttpContext) {
    await auth.use('web').logout()
    return response.redirect().toRoute('session.create')
  }
}

import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import { memberValidator } from '#validators/account'

/** Household members: every member sees and edits the same data */
export default class MembersController {
  async store({ request, response, session }: HttpContext) {
    const { fullName, email, password } = await request.validateUsing(memberValidator)
    await User.create({ fullName, email, password })
    session.flash('success', 'Member added')
    response.redirect().back()
  }
}

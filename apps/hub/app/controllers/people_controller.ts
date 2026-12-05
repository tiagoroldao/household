import type { HttpContext } from '@adonisjs/core/http'
import { addPerson, listPeople } from '#services/people'
import { listPendingInvites } from '#services/invites'
import { personValidator } from '#validators/account'

export default class PeopleController {
  async index({ inertia, auth }: HttpContext) {
    return inertia.render('people/index', {
      people: await listPeople(),
      invites: auth.user?.isAdmin ? await listPendingInvites() : [],
    })
  }

  async store({ request, response, session }: HttpContext) {
    const input = await request.validateUsing(personValidator)
    await addPerson(input)
    session.flash('success', `Added ${input.name}`)
    return response.redirect().back()
  }
}

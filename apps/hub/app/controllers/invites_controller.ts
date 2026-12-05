import type { HttpContext } from '@adonisjs/core/http'
import {
  acceptInvite,
  createInvite,
  InviteError,
  invitePerson,
  revokeInvite,
  usableInvite,
} from '#services/invites'
import { acceptInviteValidator, inviteValidator } from '#validators/account'

/** Invite only: admins make links, people make their account from one */
export default class InvitesController {
  async store({ request, response, session, auth }: HttpContext) {
    const input = await request.validateUsing(inviteValidator)
    try {
      const { url, invite } = await createInvite(auth.user!, input)
      const who = invite.name ?? 'them'
      session.flash('secret', {
        label: `Invite link for ${who}: send it to them (valid 7 days)`,
        value: url,
      })
    } catch (error) {
      if (!(error instanceof InviteError)) throw error
      session.flash('error', error.message)
    }
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await revokeInvite(Number(params.id))
    session.flash('success', 'Invite revoked')
    return response.redirect().back()
  }

  async show({ params, inertia, auth, response }: HttpContext) {
    if (await auth.use('web').check()) return response.redirect().toRoute('home')
    const invite = await usableInvite(params.token)
    if (!invite) return inertia.render('auth/invite', { invite: null })
    const person = await invitePerson(invite)
    return inertia.render('auth/invite', {
      invite: {
        token: params.token,
        name: person?.name ?? invite.name ?? '',
        email: invite.email ?? '',
        isAdmin: !!invite.isAdmin,
      },
    })
  }

  async accept({ params, request, response, session, auth }: HttpContext) {
    const input = await request.validateUsing(acceptInviteValidator)
    try {
      const account = await acceptInvite(params.token, input)
      await auth.use('web').login(account)
      return response.redirect().toRoute('home')
    } catch (error) {
      if (!(error instanceof InviteError)) throw error
      session.flash('error', error.message)
      return response.redirect().back()
    }
  }
}

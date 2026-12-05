import { createHash, randomBytes } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import Account from '#models/account'
import Invite from '#models/invite'
import Person from '#models/person'
import env from '#start/env'
import type { InviteView } from '#shared/views'

/**
 * Invite only: a person makes their account from a link an admin sent
 * them. The first admin's link is made at first boot and printed in the
 * hub's log (start/first_boot.ts).
 */

const INVITE_DAYS = 7
const FIRST_BOOT_HOURS = 24
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex')
export const inviteUrl = (token: string) => `${env.get('APP_URL')}/invite/${token}`

export class InviteError extends Error {}

async function make(fields: Partial<Invite>, expiresAt: DateTime) {
  const token = randomBytes(32).toString('base64url')
  const invite = await Invite.create({ ...fields, tokenHash: hashOf(token), expiresAt })
  return { token, url: inviteUrl(token), invite }
}

/** An admin invites someone: an existing person without an account, or someone new */
export async function createInvite(
  admin: Account,
  input: { personId?: string; name?: string; email?: string; isAdmin?: boolean }
) {
  if (input.personId) {
    const person = await Person.findOrFail(input.personId)
    if (await Account.findBy('personId', person.id))
      throw new InviteError(`${person.name} already signs in`)
  } else if (!input.name) {
    throw new InviteError('Say who the invite is for')
  }
  return make(
    {
      personId: input.personId ?? null,
      name: input.personId ? null : input.name!.trim(),
      email: input.email ?? null,
      isAdmin: !!input.isAdmin,
      createdBy: admin.id,
    },
    DateTime.now().plus({ days: INVITE_DAYS })
  )
}

/**
 * At first boot (no account yet): an admin invite, printed in the log. A
 * fresh one each boot until it's used, so a lost link is one restart away.
 */
export async function firstBootInvite() {
  if (await Account.first()) return null
  await Invite.query().whereNull('createdBy').whereNull('usedAt').delete()
  return make(
    { name: null, email: env.get('HUB_ADMIN_EMAIL') ?? null, isAdmin: true, createdBy: null },
    DateTime.now().plus({ hours: FIRST_BOOT_HOURS })
  )
}

/** The invite a link carries, if it can still be used */
export async function usableInvite(token: string) {
  const invite = await Invite.findBy('tokenHash', hashOf(token))
  if (!invite || invite.usedAt || invite.expiresAt < DateTime.now()) return null
  return invite
}

export async function invitePerson(invite: Invite) {
  return invite.personId ? Person.find(invite.personId) : null
}

/** Make the account (and the person, when new); the invite is spent */
export async function acceptInvite(
  token: string,
  input: { name: string; email: string; password: string }
) {
  return db.transaction(async (trx) => {
    const invite = await Invite.query({ client: trx })
      .where('tokenHash', hashOf(token))
      .forUpdate()
      .first()
    if (!invite || invite.usedAt || invite.expiresAt < DateTime.now()) {
      throw new InviteError('This invite has expired or was already used')
    }
    const person = invite.personId
      ? await Person.findOrFail(invite.personId, { client: trx })
      : await Person.create({ name: input.name.trim(), isChild: false }, { client: trx })
    if (invite.personId && input.name.trim()) {
      person.name = input.name.trim()
      await person.useTransaction(trx).save()
    }
    const account = await Account.create(
      {
        personId: person.id,
        email: input.email,
        password: input.password,
        isAdmin: !!invite.isAdmin,
      },
      { client: trx }
    )
    invite.usedAt = DateTime.now()
    await invite.useTransaction(trx).save()
    return account
  })
}

export async function listPendingInvites(): Promise<InviteView[]> {
  const invites = await Invite.query()
    .whereNull('usedAt')
    .whereNotNull('createdBy')
    .where('expiresAt', '>', DateTime.now().toSQL()!)
    .orderBy('createdAt', 'desc')
  const people = await Person.query().whereIn(
    'id',
    invites.map((i) => i.personId).filter((id): id is string => !!id)
  )
  return invites.map((i) => ({
    id: i.id,
    name: i.name ?? people.find((p) => p.id === i.personId)?.name ?? '',
    email: i.email,
    isAdmin: !!i.isAdmin,
    expiresAt: i.expiresAt.toISO()!,
  }))
}

export async function revokeInvite(id: number) {
  await Invite.query().where('id', id).whereNull('usedAt').delete()
}

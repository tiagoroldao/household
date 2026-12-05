import db from '@adonisjs/lucid/services/db'
import { linkFor, type Person as PersonEntry } from '@household/kit'
import Account from '#models/account'
import Person from '#models/person'
import type { PersonView } from '#shared/views'

/** The household's people, and who of them signs in */

export function personEntry(person: Person): PersonEntry {
  return {
    id: person.id,
    name: person.name,
    isChild: !!person.isChild,
    uri: linkFor('hub', 'person', person.id),
  }
}

export async function listPeople(): Promise<PersonView[]> {
  const people = await Person.query().preload('account').orderBy('name')
  return people.map((p) => ({
    ...personEntry(p),
    email: p.account?.email ?? null,
    isAdmin: !!p.account?.isAdmin,
  }))
}

export async function peopleEntries() {
  const people = await Person.query().orderBy('name')
  return people.map(personEntry)
}

export async function addPerson(input: { name: string; isChild?: boolean }) {
  return Person.create({ name: input.name.trim(), isChild: !!input.isChild })
}

/** A person and their account together: the first admin, or a new member */
export async function addMember(input: {
  name: string
  email: string
  password: string
  isAdmin?: boolean
}) {
  return db.transaction(async (trx) => {
    const person = await Person.create({ name: input.name.trim(), isChild: false }, { client: trx })
    const account = await Account.create(
      {
        personId: person.id,
        email: input.email,
        password: input.password,
        isAdmin: !!input.isAdmin,
      },
      { client: trx }
    )
    return { person, account }
  })
}

export async function giveAccount(person: Person, input: { email: string; password: string }) {
  if (await Account.findBy('personId', person.id))
    throw new Error(`${person.name} already signs in`)
  return Account.create({
    personId: person.id,
    email: input.email,
    password: input.password,
    isAdmin: false,
  })
}

/** What tokens and the ID token say about an account */
export async function accountClaims(accountId: string) {
  const account = await Account.find(Number(accountId))
  if (!account) return null
  await account.load('person')
  return {
    sub: String(account.id),
    name: account.person.name,
    person: account.person.id,
    email: account.email,
  }
}

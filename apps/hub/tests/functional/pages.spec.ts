import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DateTime } from 'luxon'
import Account from '#models/account'
import Client from '#models/client'
import Person from '#models/person'
import PersonalAccessToken from '#models/personal_access_token'
import { addPerson } from '#services/people'
import {
  acceptInvite,
  createInvite,
  firstBootInvite,
  revokeInvite,
  usableInvite,
} from '#services/invites'
import { member } from '#tests/helpers/fixtures'

const tokenOf = (url: string) => url.split('/invite/')[1]

test.group('Hub pages', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a fresh hub has no sign-up: its first admin comes from a one-time link', async ({
    client,
    assert,
  }) => {
    const login = await client.get('/login').withInertia()
    login.assertInertiaPropsContains({ firstBoot: true })
    const setup = await client.get('/setup').redirects(0)
    setup.assertStatus(404)

    const first = await firstBootInvite()
    const token = tokenOf(first!.url)
    const accept = await client
      .post(`/invite/${token}`)
      .withCsrfToken()
      .form({
        name: 'Ana',
        email: 'ana@hub.test',
        password: 'password123',
        passwordConfirmation: 'password123',
      })
      .redirects(0)
    accept.assertHeader('location', '/')
    const account = await Account.findByOrFail('email', 'ana@hub.test')
    assert.isTrue(!!account.isAdmin)

    // Once there's an account, no more first-boot links
    assert.isNull(await firstBootInvite())
  })

  test('an admin invites someone new; the link works once', async ({ client, assert }) => {
    const { account: admin } = await member({ isAdmin: true })
    const response = await client
      .post('/invites')
      .loginAs(admin)
      .withCsrfToken()
      .form({ name: 'Rui', email: 'rui@hub.test' })
      .redirects(0)
    const secret = response.flashMessages().secret as { value: string }
    const token = tokenOf(secret.value)

    const page = await client.get(`/invite/${token}`).withInertia()
    page.assertInertiaPropsContains({
      invite: { name: 'Rui', email: 'rui@hub.test', isAdmin: false },
    })

    const form = {
      name: 'Rui',
      email: 'rui@hub.test',
      password: 'password123',
      passwordConfirmation: 'password123',
    }
    await client.post(`/invite/${token}`).withCsrfToken().form(form).redirects(0)
    const account = await Account.findByOrFail('email', 'rui@hub.test')
    assert.isFalse(!!account.isAdmin)
    const person = await Person.findOrFail(account.personId)
    assert.equal(person.name, 'Rui')

    // Spent
    const spent = await client.get(`/invite/${token}`).withInertia()
    spent.assertInertiaPropsContains({
      invite: null,
    })
    await client
      .post(`/invite/${token}`)
      .withCsrfToken()
      .form({ ...form, email: 'other@hub.test' })
    assert.isNull(await Account.findBy('email', 'other@hub.test'))
  })

  test('an invite gives an account to someone already in the household', async ({ assert }) => {
    const { account: admin } = await member({ isAdmin: true })
    const child = await addPerson({ name: 'Maria', isChild: true })
    const { token } = await createInvite(admin, { personId: child.id })
    const account = await acceptInvite(token, {
      name: 'Maria',
      email: 'maria@hub.test',
      password: 'password123',
    })
    assert.equal(account.personId, child.id)
    await assert.rejects(() => createInvite(admin, { personId: child.id }))
  })

  test('expired and revoked invites are refused', async ({ assert }) => {
    const { account: admin } = await member({ isAdmin: true })
    const old = await createInvite(admin, { name: 'Old' })
    old.invite.expiresAt = DateTime.now().minus({ minutes: 1 })
    await old.invite.save()
    assert.isNull(await usableInvite(old.token))
    await assert.rejects(() =>
      acceptInvite(old.token, { name: 'Old', email: 'old@hub.test', password: 'password123' })
    )

    const revoked = await createInvite(admin, { name: 'Gone' })
    await revokeInvite(revoked.invite.id)
    assert.isNull(await usableInvite(revoked.token))
  })

  test('only admins invite, and manage clients', async ({ client }) => {
    const { account } = await member()
    const invite = await client
      .post('/invites')
      .loginAs(account)
      .withCsrfToken()
      .form({ name: 'Someone' })
    invite.assertStatus(403)
    const clients = await client.get('/clients').loginAs(account)
    clients.assertStatus(403)
    const add = await client
      .post('/clients')
      .loginAs(account)
      .withCsrfToken()
      .form({ name: 'x', redirectUris: 'http://localhost/cb', authMethod: 'none' })
    add.assertStatus(403)
  })

  test('an admin adds a client and sees its secret once', async ({ client, assert }) => {
    const { account: admin } = await member({ isAdmin: true })
    const response = await client
      .post('/clients')
      .loginAs(admin)
      .withCsrfToken()
      .form({
        name: 'claude.ai',
        redirectUris: 'https://claude.ai/api/mcp/auth_callback',
        authMethod: 'client_secret_basic',
      })
      .redirects(0)
    const secret = response.flashMessages().secret as { label: string; value: string }
    const stored = await Client.firstOrFail()
    assert.include(secret.label, stored.id)
    assert.deepEqual(stored.redirectUris, ['https://claude.ai/api/mcp/auth_callback'])
    assert.notEqual(stored.clientSecret, secret.value) // kept encrypted

    const list = await client.get('/clients').loginAs(admin).withInertia()
    list.assertInertiaPropsContains({ clients: [{ id: stored.id, name: 'claude.ai' }] })
  })

  test('only admins add apps', async ({ client }) => {
    const { account } = await member()
    const response = await client
      .post('/apps')
      .loginAs(account)
      .withCsrfToken()
      .form({ url: 'http://x.test' })
    response.assertStatus(403)
  })

  test('a member makes a personal token, shown once', async ({ client, assert }) => {
    const { account } = await member()
    const response = await client
      .post('/access/tokens')
      .loginAs(account)
      .withCsrfToken()
      .json({ name: 'phone', scopes: ['hub:read'] })
      .redirects(0)
    const secret = response.flashMessages().secret as { value: string }
    assert.match(secret.value, /^hhp_/)
    const stored = await PersonalAccessToken.findByOrFail('accountId', account.id)
    assert.deepEqual(stored.scopes, ['hub:read'])
    assert.notEqual(stored.tokenHash, secret.value)
  })
})

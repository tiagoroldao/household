import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import { createMember } from '#tests/helpers/fixtures'

test.group('Sign in and first run', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('pages need a signed-in member', async ({ client }) => {
    const response = await client.get('/').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })

  test('with no member yet, sign in leads to setup', async ({ client }) => {
    const response = await client.get('/login').redirects(0)
    response.assertHeader('location', '/setup')
  })

  test('setup creates the first member and signs them in', async ({ client, assert }) => {
    const response = await client
      .post('/setup')
      .withCsrfToken()
      .form({
        fullName: 'Ana',
        email: 'ana@basket.test',
        password: 'password123',
        passwordConfirmation: 'password123',
      })
      .redirects(0)
    response.assertHeader('location', '/')
    const user = await User.findByOrFail('email', 'ana@basket.test')
    assert.equal(user.fullName, 'Ana')
    assert.notEqual(user.password, 'password123')
  })

  test('setup is closed once a member exists', async ({ client, assert }) => {
    await createMember()
    const response = await client
      .post('/setup')
      .withCsrfToken()
      .form({
        email: 'x@basket.test',
        password: 'password123',
        passwordConfirmation: 'password123',
      })
      .redirects(0)
    response.assertHeader('location', '/login')
    const users = await User.all()
    assert.lengthOf(users, 1)
  })

  test('a member signs in with email and password', async ({ client }) => {
    const user = await createMember()
    const response = await client
      .post('/login')
      .withCsrfToken()
      .form({ email: user.email, password: 'password123' })
      .redirects(0)
    response.assertHeader('location', '/')
  })

  test('a wrong password is refused', async ({ client }) => {
    const user = await createMember()
    const response = await client
      .post('/login')
      .withCsrfToken()
      .header('referer', '/login')
      .form({ email: user.email, password: 'wrong-password' })
      .redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/login')
  })
})

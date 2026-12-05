import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import User from '#models/user'
import { createMember } from '#tests/helpers/fixtures'
import { mcpRequest } from '#tests/helpers/mcp'

test.group('Settings: MCP tokens and members', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('a new token is shown once and works for MCP', async ({ client, assert }) => {
    const user = await createMember()
    const response = await client
      .post('/settings/tokens')
      .loginAs(user)
      .withCsrfToken()
      .header('referer', '/settings')
      .form({ name: 'Claude' })
      .redirects(0)
    response.assertStatus(302)
    const token = response.flashMessages().newToken as string
    assert.match(token, /^bsk_/)

    const mcp = await mcpRequest(client, token, 'tools/list')
    mcp.assertStatus(200)
  })

  test('a revoked token stops working', async ({ client }) => {
    const user = await createMember()
    const token = await User.accessTokens.create(user, ['*'], { name: 'Old' })
    await client.delete(`/settings/tokens/${token.identifier}`).loginAs(user).withCsrfToken()
    const mcp = await mcpRequest(client, token.value!.release(), 'tools/list')
    mcp.assertStatus(401)
  })

  test('the settings page lists tokens without their secrets', async ({ client, assert }) => {
    const user = await createMember()
    await User.accessTokens.create(user, ['*'], { name: 'Phone' })
    const page = await client.get('/settings').loginAs(user).withInertia()
    page.assertInertiaComponent('settings/index')
    assert.deepEqual(
      page.inertiaProps.tokens.map((t: { name: string }) => t.name),
      ['Phone']
    )
    assert.notInclude(JSON.stringify(page.inertiaProps), 'bsk_')
  })

  test('a member adds another member', async ({ client, assert }) => {
    const user = await createMember()
    await client.post('/settings/members').loginAs(user).withCsrfToken().form({
      fullName: 'Bea',
      email: 'bea@basket.test',
      password: 'password123',
      passwordConfirmation: 'password123',
    })
    assert.isNotNull(await User.findBy('email', 'bea@basket.test'))
  })
})

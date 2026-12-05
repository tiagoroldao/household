import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { memberSession } from '@household/kit/testing'

test.group('More page and signing in', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('sends visitors to sign in through the hub', async ({ client }) => {
    const response = await client.get('/lists').redirects(0)
    response.assertStatus(302)
    response.assertHeader('location', '/auth/login?next=%2Flists')
  })

  test('shows the MCP address and points to the hub for people and access', async ({
    client,
    assert,
  }) => {
    const page = await client.get('/settings').withSession(memberSession()).withInertia()
    page.assertInertiaComponent('settings/index')
    assert.equal(page.inertiaProps.mcpUrl, 'http://localhost:3334/mcp')
    assert.equal(page.inertiaProps.hubUrl, 'http://hub.test')
    assert.equal(page.inertiaProps.member.name, 'Test Member')
  })
})

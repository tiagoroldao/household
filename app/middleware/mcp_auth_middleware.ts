import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Authenticates an MCP client with a member's access token, sent as
 * `Authorization: Bearer <token>` or, for clients that only take a URL
 * (claude.ai custom connectors), as the last path segment: `/mcp/<token>`.
 */
export default class McpAuthMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const pathToken = ctx.params.token
    if (pathToken && !ctx.request.header('authorization')) {
      ctx.request.request.headers.authorization = `Bearer ${pathToken}`
    }
    if (!(await ctx.auth.use('api').check())) {
      return ctx.response
        .status(401)
        .json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized' }, id: null })
    }
    return next()
  }
}

import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Sends the provider's requests (under /oidc, and its discovery documents)
 * to oidc-provider, everything else to Adonis. Used by bin/server.ts and
 * the functional tests.
 */
type Handler = (req: IncomingMessage, res: ServerResponse) => unknown

const DISCOVERY = new Set([
  '/.well-known/openid-configuration',
  '/.well-known/oauth-authorization-server',
])

export function withOidc(adonis: Handler): Handler {
  return async (req, res) => {
    const path = (req.url ?? '/').split('?')[0]
    if (!path.startsWith('/oidc/') && !DISCOVERY.has(path)) return adonis(req, res)
    // OAuth clients (MCP) look for the RFC 8414 document; it's the same one
    if (path === '/.well-known/oauth-authorization-server') {
      req.url = req.url!.replace(path, '/.well-known/openid-configuration')
    }
    const { oidcProvider } = await import('#oidc/provider')
    const provider = await oidcProvider()
    return provider.callback()(req, res)
  }
}

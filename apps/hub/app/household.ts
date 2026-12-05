import { createLocalJWKSet, type JWTVerifyGetKey } from 'jose'
import { configureVerifier, defineHouseholdApp } from '@household/kit'
import { publicKeys } from '#services/keys'
import { hubActorForToken } from '#services/tokens'
import { registerTools } from '#mcp/tools'
import { GUIDELINES, INSTRUCTIONS } from '#mcp/guidelines'

/**
 * The hub as a resource server: its MCP server, through the kit like any
 * app. It checks its own tokens: JWTs against its own keys, personal
 * tokens in its database.
 */
let local: JWTVerifyGetKey | undefined
configureVerifier({
  keys: async (header, token) => {
    local ??= createLocalJWKSet(await publicKeys())
    return local(header, token)
  },
  introspect: hubActorForToken,
})

export const household = defineHouseholdApp({
  name: 'Household',
  description: "The household's directory: apps, people, and links between them.",
  version: '0.1.0',
  scopes: {
    read: 'See the apps and people, and follow links',
    write: 'Nothing: the hub is read-only',
  },
  links: {},
  mcp: {
    instructions: INSTRUCTIONS,
    guidelines: GUIDELINES,
    guidelinesSummary:
      'how to work across apps: link instead of copying, people ids, private apps.',
    register: registerTools,
  },
})

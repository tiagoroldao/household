import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { Actor } from './auth/actor.js'
import { buildManifest, type ManifestInput } from './manifest.js'
import { createAppServer, type LinkSummarizer, type ToolCall } from './mcp.js'
import { householdConfig } from './config.js'

/**
 * Everything the kit needs to know about an app, in one place
 * (`app/household.ts` in each app): its manifest, how to read its links,
 * and its MCP server.
 */
export type HouseholdAppDefinition = Omit<ManifestInput, 'id' | 'linkTypes'> & {
  links: Record<string, { name: string; web: string; summarize: LinkSummarizer }>
  mcp: {
    instructions: string
    guidelines: string
    guidelinesSummary: string
    register: (server: McpServer, actor: Actor) => void
    onToolCall?: (call: ToolCall) => void | Promise<void>
  }
}

export type HouseholdApp = ReturnType<typeof defineHouseholdApp>

export function defineHouseholdApp(definition: HouseholdAppDefinition) {
  const config = () => householdConfig()
  return {
    definition,
    get id() {
      return config().appId
    },
    manifest() {
      const { appId, appUrl } = config()
      return buildManifest(
        {
          ...definition,
          id: appId,
          linkTypes: Object.entries(definition.links).map(([type, l]) => ({
            type,
            name: l.name,
            web: l.web,
          })),
        },
        appUrl
      )
    },
    mcpServer(actor: Actor) {
      const server = createAppServer(
        {
          appId: config().appId,
          name: definition.name,
          version: definition.version,
          instructions: definition.mcp.instructions,
          guidelines: definition.mcp.guidelines,
          guidelinesSummary: definition.mcp.guidelinesSummary,
          links: definition.links,
          onToolCall: definition.mcp.onToolCall,
        },
        actor
      )
      definition.mcp.register(server, actor)
      return server
    },
  }
}

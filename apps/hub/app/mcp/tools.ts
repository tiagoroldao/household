import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { listApps } from '#services/apps'
import { peopleEntries } from '#services/people'
import { resolveLink } from '#services/links'

/** The hub's tools: all read-only, a directory for the model */
export function registerTools(server: McpServer, actor: Actor) {
  server.registerTool(
    'list_apps',
    {
      description:
        "The household's apps: what each is for, its MCP URL, its sensitivity (private apps: don't copy their data elsewhere), and the record types it can link to.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(async () => {
      const apps = await listApps()
      return apps.map((a) => ({
        id: a.id,
        name: a.name,
        description: a.description,
        url: a.url,
        mcp: `${a.url}/mcp`,
        sensitivity: a.sensitivity,
        linkTypes: a.linkTypes,
      }))
    })
  )

  server.registerTool(
    'list_people',
    {
      description:
        'Everyone in the household, children included: their ids are what every app stores for a person.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => peopleEntries())
  )

  server.registerTool(
    'resolve_link',
    {
      description:
        'Read what an hh:// link points at, from the app that owns it: title, summary, date, people and its page. Only for apps this client may read.',
      inputSchema: { uri: z.string().describe('hh://<app>/<type>/<id>') },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    handler(({ uri }) => resolveLink(uri, actor))
  )
}

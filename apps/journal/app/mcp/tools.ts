import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { VISIBILITIES } from '#shared/entries'
import {
  deleteEntry,
  getEntry,
  listEntries,
  listTags,
  searchEntries,
  updateEntry,
  writeEntry,
} from '#services/entries'

/**
 * The journal's MCP tools: thin, validation with zod, then a service (which
 * keeps private entries to their author). Read tools carry
 * `readOnlyHint: true`; the others need the write scope and are hidden
 * from read-only clients (the kit does that).
 */

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'A day is YYYY-MM-DD')
  .describe("A day, YYYY-MM-DD, in the member's own time zone")
const visibility = z
  .enum(VISIBILITIES)
  .describe('private: only the author sees it (the default); household: every member does')
const people = z
  .array(z.string().min(1))
  .describe("Person ids (the hub's) of the people the entry is about")
const tags = z.array(z.string().min(1)).describe('Short tags, e.g. ["holiday", "school"]')
const links = z
  .array(z.string().startsWith('hh://'))
  .describe('hh:// links to records in other apps, besides those written in the body')
const id = z.number().int().describe('The entry id')

const ENTRY_RESULT =
  'Each entry has its uri (hh://journal/entry/<id>) to link to it, the author and people as person ids, and their names in `names`.'

export function registerTools(server: McpServer, actor: Actor) {
  server.registerTool(
    'list_entries',
    {
      description: `List the journal entries the member may see (their own, and those shared with the household), newest day first. Filter by day range, a person it is about, a tag or visibility. ${ENTRY_RESULT}`,
      inputSchema: {
        from: day.optional().describe('First day, YYYY-MM-DD, included'),
        to: day.optional().describe('Last day, YYYY-MM-DD, included'),
        person: z.string().optional().describe('Only entries about this person id'),
        tag: z.string().optional(),
        visibility: visibility.optional(),
        limit: z.number().int().min(1).max(200).default(50),
      },
      annotations: { readOnlyHint: true },
    },
    handler(({ limit, ...filters }) => listEntries(actor, filters, limit))
  )

  server.registerTool(
    'get_entry',
    {
      description: `One entry, with its full body. ${ENTRY_RESULT}`,
      inputSchema: { id },
      annotations: { readOnlyHint: true },
    },
    handler(({ id: entryId }) => getEntry(entryId, actor))
  )

  server.registerTool(
    'search_entries',
    {
      description: `Find entries by words in their title, body or tags (every word must appear). ${ENTRY_RESULT}`,
      inputSchema: {
        query: z.string().min(1),
        limit: z.number().int().min(1).max(200).default(20),
      },
      annotations: { readOnlyHint: true },
    },
    handler(({ query, limit }) => searchEntries(actor, query, limit))
  )

  server.registerTool(
    'list_tags',
    {
      description:
        'The tags in use on the entries the member may see, most used first. Reuse them rather than inventing near-duplicates.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => listTags(actor))
  )

  server.registerTool(
    'write_entry',
    {
      description:
        "Write a journal entry for the member you're talking to (they are its author). The body is their own words, not your summary. Private unless they said to share it with the household. hh:// links in the body are kept as the entry's links.",
      inputSchema: {
        body: z.string().min(1).describe("The member's words, plain text or markdown"),
        day: day.optional().describe("The member's day, YYYY-MM-DD; today if left out"),
        title: z.string().max(200).optional(),
        visibility: visibility.default('private'),
        people: people.optional(),
        tags: tags.optional(),
        links: links.optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler((input) => writeEntry(input, actor))
  )

  server.registerTool(
    'update_entry',
    {
      description:
        "Change one of the member's own entries; fields left out stay as they are, and `people`, `tags` and `links` replace the old lists. Only the author may change an entry. Don't rewrite their words unless they asked.",
      inputSchema: {
        id,
        body: z.string().min(1).optional(),
        day: day.optional(),
        title: z.string().max(200).nullable().optional().describe('null removes the title'),
        visibility: visibility.optional(),
        people: people.optional(),
        tags: tags.optional(),
        links: links.optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id: entryId, ...changes }) => updateEntry(entryId, changes, actor))
  )

  server.registerTool(
    'delete_entry',
    {
      description: "Delete one of the member's own entries, for good. Ask the member first.",
      inputSchema: { id },
      annotations: { destructiveHint: true },
    },
    handler(async ({ id: entryId }) => {
      await deleteEntry(entryId, actor)
      return { deleted: entryId }
    })
  )
}

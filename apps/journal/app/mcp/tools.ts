import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { FACETS, FACET_INFO, TIME, VISIBILITIES } from '#shared/entries'
import { FACT_TYPES, FACT_TYPE_NAMES, type FactType } from '#shared/facts'
import {
  deleteEntry,
  entrySummary,
  getEntry,
  listEntries,
  listTags,
  peopleOptions,
  searchEntries,
  updateEntry,
  writeEntry,
} from '#services/entries'
import { deleteThread, getThread, listThreads, openThread, updateThread } from '#services/threads'
import { exportEntries, markExtracted } from '#services/extraction'
import type { EntryView } from '#shared/views'

/**
 * The journal's MCP tools: thin, validation with zod, then a service (which
 * keeps entries to whom may see them). Read tools carry
 * `readOnlyHint: true`; the others need the write scope and are hidden
 * from read-only clients (the kit does that).
 */

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'A day is YYYY-MM-DD')
  .describe("A day, YYYY-MM-DD, in the member's own time zone")
const time = z
  .string()
  .regex(TIME, 'A time is HH:MM')
  .describe("A time of day, HH:MM (24 hours), the member's own")
const visibility = z
  .enum(VISIBILITIES)
  .describe(
    "private: only the author (the default); adults: members who aren't children (a child's health, family matters); household: every member"
  )
const facet = z
  .enum(FACETS)
  .describe(
    `The part of life it is about, one of: ${FACETS.map((f) => `${f} (${FACET_INFO[f].description})`).join('; ')}`
  )
const people = z
  .array(z.string().min(1))
  .describe('Person ids (from list_people) of the people the entry is about')
const tags = z.array(z.string().min(1)).describe('Short tags, e.g. ["holiday", "school"]')
const links = z
  .array(z.string().startsWith('hh://'))
  .describe('hh:// links to records in other apps, besides those written in the body')
const id = z.number().int().describe('The entry id')
const threadId = z.number().int().describe('The thread id (list_threads)')
const fact = z.object({
  type: z
    .enum(FACT_TYPE_NAMES as [string, ...string[]])
    .describe('The fact type (list_fact_types)'),
  person: z
    .string()
    .optional()
    .describe('Person id it is about; may be left out when the entry is about one person'),
  day: day.optional().describe("The fact's day when not the entry's, YYYY-MM-DD"),
  at: time.optional().describe('When, HH:MM, if known (a dose at 14:00)'),
  data: z
    .record(z.string(), z.union([z.string(), z.number()]))
    .describe("The type's fields, e.g. { value: 38.6, unit: 'C' }"),
})
const facts = z
  .array(fact)
  .describe(
    'Structured facts the entry records, next to the words: a temperature, a dose, a symptom, a milestone. Types and fields: list_fact_types.'
  )
const detail = z
  .enum(['summary', 'full'])
  .default('summary')
  .describe('summary: bodies cut to an excerpt (get_entry for one in full); full: whole bodies')

const ENTRY_RESULT =
  'Each entry has its uri (hh://journal/entry/<id>) to link to it, its facet, facts (typed, with a readable `text`), its thread if any, the author and people as person ids, and their names in `names`.'
const THREAD_RESULT =
  'Each thread has its uri (hh://journal/thread/<id>), status (open, closed), start and end day, and how many entries it has that the member may see.'

const listed = (views: EntryView[], level: 'summary' | 'full') =>
  level === 'full' ? views : views.map(entrySummary)

function factTypeViews(only?: string) {
  return Object.entries(FACT_TYPES as Record<string, FactType>)
    .filter(([, spec]) => !only || spec.facet === only)
    .map(([type, spec]) => ({ type, ...spec }))
}

export function registerTools(server: McpServer, actor: Actor) {
  server.registerTool(
    'list_people',
    {
      description:
        "The household's people (children included), with the ids to use in `people`, a fact's `person` and filters. Never guess an id from a name: when it isn't clear who something is about, ask.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => peopleOptions())
  )

  server.registerTool(
    'list_facets',
    {
      description:
        'The facets of life an entry can be about (one per entry), with what each covers. Every entry has one; pick the closest, other when none fits.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => FACETS.map((f) => ({ facet: f, ...FACET_INFO[f] })))
  )

  server.registerTool(
    'list_fact_types',
    {
      description:
        'The types of facts an entry can record, with their fields (required ones marked) and whether they are about a person. Record a fact whenever the member gives one (a temperature, a medicine and dose, a symptom, a diagnosis, a first).',
      inputSchema: { facet: facet.optional().describe('Only the types of this facet') },
      annotations: { readOnlyHint: true },
    },
    handler(({ facet: only }) => factTypeViews(only))
  )

  server.registerTool(
    'list_entries',
    {
      description: `List the journal entries the member may see, newest first. Filter by day range, facet, a person it is about, a tag, a thread, a fact type, visibility or whether it was moved to another app. ${ENTRY_RESULT}`,
      inputSchema: {
        from: day.optional().describe('First day, YYYY-MM-DD, included'),
        to: day.optional().describe('Last day, YYYY-MM-DD, included'),
        facet: facet.optional(),
        person: z.string().optional().describe('Only entries about this person id'),
        tag: z.string().optional(),
        threadId: threadId.optional().describe('Only entries of this thread'),
        factType: z
          .string()
          .optional()
          .describe(
            'Only entries with a fact of this type, or under it: "health" for every health.* fact'
          ),
        visibility: visibility.optional(),
        extracted: z
          .boolean()
          .optional()
          .describe('true: only entries moved to another app; false: only those not moved'),
        detail,
        limit: z.number().int().min(1).max(200).default(50),
      },
      annotations: { readOnlyHint: true },
    },
    handler(async ({ limit, detail: level, ...filters }) =>
      listed(await listEntries(actor, filters, limit), level)
    )
  )

  server.registerTool(
    'get_entry',
    {
      description: `One entry, with its full body and facts. ${ENTRY_RESULT}`,
      inputSchema: { id },
      annotations: { readOnlyHint: true },
    },
    handler(({ id: entryId }) => getEntry(entryId, actor))
  )

  server.registerTool(
    'search_entries',
    {
      description: `Find entries by words in their title, body, tags or facts (every word must appear), optionally within a facet or a day range. ${ENTRY_RESULT}`,
      inputSchema: {
        query: z.string().min(1),
        facet: facet.optional(),
        from: day.optional(),
        to: day.optional(),
        detail,
        limit: z.number().int().min(1).max(200).default(20),
      },
      annotations: { readOnlyHint: true },
    },
    handler(async ({ query, limit, detail: level, ...filters }) =>
      listed(await searchEntries(actor, query, filters, limit), level)
    )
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
        "Write a journal entry for the member you're talking to (they are its author). The body is their own words, not your summary; facts hold what they gave as structured data, next to the words. Private unless they said who else sees it. hh:// links in the body are kept as the entry's links.",
      inputSchema: {
        body: z.string().min(1).describe("The member's words, plain text or markdown"),
        facet,
        day: day.optional().describe("The member's day, YYYY-MM-DD; today if left out"),
        at: time.optional().describe('The time it happened, HH:MM, when it matters'),
        title: z.string().max(200).optional(),
        visibility: visibility.default('private'),
        people: people.optional(),
        tags: tags.optional(),
        links: links.optional(),
        threadId: threadId.optional().describe('The thread it belongs to (an ongoing episode)'),
        facts: facts.optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler((input) => writeEntry(input, actor))
  )

  server.registerTool(
    'update_entry',
    {
      description:
        "Change one of the member's own entries; fields left out stay as they are, and `people`, `tags`, `links` and `facts` replace the old lists. Only the author may change an entry. Don't rewrite their words unless they asked.",
      inputSchema: {
        id,
        body: z.string().min(1).optional(),
        facet: facet.optional(),
        day: day.optional(),
        at: time.nullable().optional().describe('null removes the time'),
        title: z.string().max(200).nullable().optional().describe('null removes the title'),
        visibility: visibility.optional(),
        people: people.optional(),
        tags: tags.optional(),
        links: links.optional(),
        threadId: threadId.nullable().optional().describe('null takes it out of its thread'),
        facts: facts.optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id: entryId, ...changes }) => updateEntry(entryId, changes, actor))
  )

  server.registerTool(
    'delete_entry',
    {
      description:
        "Delete one of the member's own entries and its facts, for good. Ask the member first.",
      inputSchema: { id },
      annotations: { destructiveHint: true },
    },
    handler(async ({ id: entryId }) => {
      await deleteEntry(entryId, actor)
      return { deleted: entryId }
    })
  )

  server.registerTool(
    'list_threads',
    {
      description: `Threads the member may see: episodes that span several entries (an illness, a move, a trip), open ones first. Check the open ones before writing about something ongoing. ${THREAD_RESULT}`,
      inputSchema: {
        status: z.enum(['open', 'closed']).optional(),
        facet: facet.optional(),
        person: z.string().optional().describe('Only threads about this person id'),
        limit: z.number().int().min(1).max(200).default(50),
      },
      annotations: { readOnlyHint: true },
    },
    handler(({ limit, ...filters }) => listThreads(actor, filters, limit))
  )

  server.registerTool(
    'get_thread',
    {
      description: `One thread with its entries the member may see, oldest first, in full with their facts. ${THREAD_RESULT}`,
      inputSchema: { id: threadId },
      annotations: { readOnlyHint: true },
    },
    handler(({ id: thread }) => getThread(thread, actor))
  )

  server.registerTool(
    'open_thread',
    {
      description:
        "Open a thread for an episode that will span several entries, possibly from several members (a child's fever over days). Then write entries with its threadId. Whoever may see it can add to it.",
      inputSchema: {
        title: z.string().min(1).max(200).describe('e.g. "Ana\'s fever, December"'),
        facet,
        visibility: visibility.default('private'),
        people: people.optional().describe('Person ids of the people it is about'),
        startDay: day.optional().describe('When it began; today if left out'),
        notes: z.string().max(2000).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler((input) => openThread(input, actor))
  )

  server.registerTool(
    'update_thread',
    {
      description:
        'Change a thread: close it when the episode is over (its end day defaults to its latest entry), reopen it, rename it, change its people or notes. Anyone who may see it can; only who opened it changes its visibility.',
      inputSchema: {
        id: threadId,
        title: z.string().min(1).max(200).optional(),
        status: z.enum(['open', 'closed']).optional(),
        endDay: day.nullable().optional(),
        facet: facet.optional(),
        visibility: visibility.optional(),
        people: people.optional(),
        startDay: day.optional(),
        notes: z.string().max(2000).nullable().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id: thread, ...changes }) => updateThread(thread, changes, actor))
  )

  server.registerTool(
    'delete_thread',
    {
      description:
        'Delete a thread the member opened; its entries stay, in no thread. Ask the member first.',
      inputSchema: { id: threadId },
      annotations: { destructiveHint: true },
    },
    handler(async ({ id: thread }) => {
      await deleteThread(thread, actor)
      return { deleted: thread }
    })
  )

  server.registerTool(
    'export_entries',
    {
      description:
        'Only when the member asks to move records into another household app made for them (e.g. their health history into a health app): the entries they may see matching the filters, oldest first, in full with facts, and their threads. Write them into the other app, then call mark_extracted for each. Never use it to copy entries anywhere else.',
      inputSchema: {
        facet: facet.optional(),
        factType: z.string().optional().describe('A fact type, or a prefix: "health"'),
        person: z.string().optional(),
        from: day.optional(),
        to: day.optional(),
        threadId: threadId.optional(),
        extracted: z
          .boolean()
          .default(false)
          .describe('false (the default): only entries not moved yet'),
        limit: z.number().int().min(1).max(500).default(200),
      },
      annotations: { readOnlyHint: true },
    },
    handler(({ limit, ...filters }) => exportEntries(actor, filters, limit))
  )

  server.registerTool(
    'mark_extracted',
    {
      description:
        "After moving an entry or thread into another app (export_entries): note where its data now lives, as that record's hh:// link. The entry stays, pointing there. `to: null` undoes it. Only the entry's author, or the thread's opener, may.",
      inputSchema: {
        uri: z.string().startsWith('hh://journal/').describe('The entry or thread uri'),
        to: z
          .string()
          .startsWith('hh://')
          .nullable()
          .describe('The new record, e.g. hh://health/episode/3; null: not moved'),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ uri, to }) => markExtracted(uri, to, actor))
  )
}

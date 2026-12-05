import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { isDay } from '#shared/days'
import { EVERY_MAX, EVERY_UNITS, MAX_NOTICE_DAYS, WEEKDAYS } from '#shared/schedules'
import { MAX_TAGS, MAX_TAG_LENGTH } from '#shared/tags'
import { peopleOptions } from '#services/people'
import {
  MAX_CATEGORY_NAME,
  categoryIdByName,
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
} from '#services/categories'
import {
  allTags,
  archiveChore,
  choreHistory,
  completeChore,
  createChore,
  deleteChore,
  getChore,
  listChores,
  skipChore,
  today,
  updateChore,
} from '#services/chores'

/**
 * The app's MCP tools: thin, validation with zod, then a service. Read
 * tools carry `readOnlyHint: true`; any other tool needs the write scope
 * and is hidden from read-only clients (the kit does that).
 */

const day = () => z.string().refine(isDay, 'A day as YYYY-MM-DD')
const choreId = () => z.number().int().positive().describe('The chore id')
const personId = () => z.string().min(1).describe('A person id from list_people')

const schedule = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('once'), day: day().describe('The day it is due') }),
    z.object({
      kind: z.literal('every'),
      count: z.number().int().min(1).max(EVERY_MAX.days).describe('Every this many units'),
      unit: z.enum(EVERY_UNITS),
      fromLastDone: z
        .boolean()
        .describe(
          'true: counted from when it was last done, the clock restarts each time ("every 2 weeks or so", maintenance-style). false: a regular rhythm on the calendar that does not drift (every other Monday = 2 weeks from a Monday)'
        ),
    }),
    z.object({ kind: z.literal('weekly'), weekdays: z.array(z.enum(WEEKDAYS)).min(1) }),
    z.object({
      kind: z.literal('monthly'),
      dayOfMonth: z
        .number()
        .int()
        .min(1)
        .max(31)
        .describe('Day of the month; the last day in shorter months'),
    }),
  ])
  .refine((s) => s.kind !== 'every' || s.count <= EVERY_MAX[s.unit], {
    message: `At most ${EVERY_MAX.weeks} weeks or ${EVERY_MAX.months} months`,
  })
  .describe(
    'When it is due. once: on one day, then done. every: every N days, weeks or months, either on a regular rhythm from its first due day (fromLastDone false) or counted from when it was last done (fromLastDone true). weekly: on these weekdays ("Mondays and Thursdays"). monthly: on a day of the month.'
  )

const category = () =>
  z
    .string()
    .max(MAX_CATEGORY_NAME)
    .nullable()
    .describe(
      'A category name from list_categories (any case); null or "" for none. An unknown name is refused: ask the user, then create_category'
    )

const tags = () =>
  z
    .array(z.string().max(MAX_TAG_LENGTH))
    .max(MAX_TAGS)
    .describe(
      `Free words (lower-cased, at most ${MAX_TAGS}, ${MAX_TAG_LENGTH} characters each); reuse the tags list_chores shows. Replaces the chore's tags`
    )

const noticeDays = () =>
  z
    .number()
    .int()
    .min(0)
    .max(MAX_NOTICE_DAYS)
    .describe(
      'How many days before its due day the chore needs attention (status "soon"); 0: on the due day'
    )

const CHORE_RESULT =
  'Each chore has its uri (hh://…), assignee (null: anyone), category (null: none), tags, schedule and scheduleText, noticeDays, nextDue (YYYY-MM-DD, null when a one-off is done), status (overdue, today, soon = needs attention, upcoming, done), lastDone ({ day, by }; by is null when the day was given without a completion, e.g. lastDone on create_chore), and for chores counted from when last done a window (start, elapsed and length in days) and windowText.'

const categoryId = () =>
  z.number().int().positive().describe('The category id, from list_categories')

export function registerTools(server: McpServer, actor: Actor) {
  server.registerTool(
    'list_people',
    {
      description:
        "The household's people (children included), with the ids to use for assignees and for who did a chore.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => peopleOptions())
  )

  server.registerTool(
    'list_chores',
    {
      description: `List active chores by next due day, and the tags in use. ${CHORE_RESULT}`,
      inputSchema: {
        due: z
          .enum(['overdue', 'today', 'soon', 'within', 'all'])
          .default('within')
          .describe(
            'overdue: due before today. today: due today. soon: needing attention (due within their noticeDays). within: due within withinDays (overdue included). all: every chore, done one-offs included.'
          ),
        withinDays: z.number().int().min(0).max(366).default(7),
        assignee: z
          .string()
          .optional()
          .describe('Only chores assigned to this person id, or "anyone" for unassigned ones'),
        category: z
          .string()
          .optional()
          .describe('Only chores in this category (a name), or "none" for uncategorised ones'),
        tag: z.string().optional().describe('Only chores with this tag'),
        includeArchived: z.boolean().default(false),
      },
      annotations: { readOnlyHint: true },
    },
    handler(async ({ category: name, ...filter }) => {
      const chores = await listChores(
        {
          ...filter,
          category:
            name?.trim().toLowerCase() === 'none'
              ? 'none'
              : ((await categoryIdByName(name)) ?? undefined),
        },
        today()
      )
      return { chores, tags: await allTags() }
    })
  )

  server.registerTool(
    'get_chore',
    {
      description: `One chore with its recent completions (newest first). ${CHORE_RESULT}`,
      inputSchema: { id: choreId() },
      annotations: { readOnlyHint: true },
    },
    handler(({ id }) => getChore(id, today()))
  )

  server.registerTool(
    'chore_history',
    {
      description:
        'Completions over a period (the last 30 days by default), newest first, with a count per person. Filter by person or chore.',
      inputSchema: {
        personId: personId().optional(),
        choreId: choreId().optional(),
        from: day().optional().describe('First day, YYYY-MM-DD'),
        to: day().optional().describe('Last day, YYYY-MM-DD; today by default'),
      },
      annotations: { readOnlyHint: true },
    },
    handler((filter) => choreHistory(filter, today()))
  )

  server.registerTool(
    'create_chore',
    {
      description:
        'Create a chore: one per recurring task, not one per occurrence. Check list_chores for an existing one first.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe("Short, in the user's words"),
        notes: z.string().max(2000).optional(),
        assignee: personId().nullable().optional().describe('A person id; leave out for anyone'),
        category: category().optional(),
        tags: tags().optional(),
        schedule,
        noticeDays: noticeDays().optional(),
        nextDue: day()
          .optional()
          .describe(
            "When it is first due, if not the schedule's next day. For a regular every-N rhythm it is the first day of the rhythm (today when left out)"
          ),
        lastDone: day()
          .optional()
          .describe(
            'For a schedule counted from when it was last done: the day it was last done, if the user says ("cleaned the filter 3 weeks ago"); it is then due one period after. Left out: due today'
          ),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler(async ({ category: name, ...input }) =>
      createChore({ ...input, categoryId: await categoryIdByName(name) }, actor, today())
    )
  )

  server.registerTool(
    'update_chore',
    {
      description:
        "Change a chore: only what is given changes. A new schedule recomputes the next due day unless nextDue is given (counted from when last done: from its last completion); nextDue alone moves this occurrence. tags replace the chore's tags. Notes are the user's: don't drop what they wrote.",
      inputSchema: {
        id: choreId(),
        title: z.string().trim().min(1).max(200).optional(),
        notes: z.string().max(2000).nullable().optional(),
        assignee: personId().nullable().optional().describe('A person id; null for anyone'),
        category: category().optional(),
        tags: tags().optional(),
        schedule: schedule.optional(),
        noticeDays: noticeDays().optional(),
        nextDue: day().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(async ({ id, category: name, ...changes }) =>
      updateChore(id, { ...changes, categoryId: await categoryIdByName(name) }, today())
    )
  )

  server.registerTool(
    'complete_chore',
    {
      description:
        "Record that someone did a chore; its next due day moves on (a one-off becomes done). Ask who did it when it isn't clear.",
      inputSchema: {
        id: choreId(),
        personId: personId()
          .optional()
          .describe('Who did it; the member you act for when left out'),
        day: day().optional().describe('The day it was done; today when left out'),
        note: z.string().max(500).optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler(({ id, ...input }) => completeChore(id, input, actor, today()))
  )

  server.registerTool(
    'skip_chore',
    {
      description:
        'Skip this occurrence of a recurring chore: its next due day moves to the following occurrence, and nothing is recorded as done. For a chore counted from when it was last done, this is "checked, not needed yet": its period restarts from today.',
      inputSchema: { id: choreId() },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler(({ id }) => skipChore(id, today()))
  )

  server.registerTool(
    'archive_chore',
    {
      description:
        'Archive a chore nobody does any more: it leaves the lists and keeps its history. archived: false restores it.',
      inputSchema: { id: choreId(), archived: z.boolean().default(true) },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id, archived }) => archiveChore(id, archived, today()))
  )

  server.registerTool(
    'delete_chore',
    {
      description:
        'Delete a chore and its whole history. Prefer archive_chore; ask the user before deleting.',
      inputSchema: { id: choreId() },
      annotations: { destructiveHint: true },
    },
    handler(async ({ id }) => {
      await deleteChore(id)
      return { deleted: id }
    })
  )

  server.registerTool(
    'list_categories',
    {
      description:
        "The household's chore categories (a managed list), with their ids and how many chores each has. A chore is in at most one.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handler(() => listCategories())
  )

  server.registerTool(
    'create_category',
    {
      description:
        'Add a chore category. Ask the user first: categories are a short list the household keeps, and a name that differs only by case is refused.',
      inputSchema: {
        name: z
          .string()
          .trim()
          .min(1)
          .max(MAX_CATEGORY_NAME)
          .describe('Short: "Kitchen", "Garden"'),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler(({ name }) => createCategory(name))
  )

  server.registerTool(
    'rename_category',
    {
      description: 'Rename a chore category; its chores stay in it.',
      inputSchema: {
        id: categoryId(),
        name: z.string().trim().min(1).max(MAX_CATEGORY_NAME),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id, name }) => renameCategory(id, name))
  )

  server.registerTool(
    'delete_category',
    {
      description:
        'Delete a chore category. Its chores are kept, uncategorised; the result says how many. Ask the user first.',
      inputSchema: { id: categoryId() },
      annotations: { destructiveHint: true },
    },
    handler(({ id }) => deleteCategory(id))
  )
}

import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { handler, type Actor } from '@household/kit'
import { isDay } from '#shared/days'
import { WEEKDAYS } from '#shared/schedules'
import { peopleOptions } from '#services/people'
import {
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
      kind: z.literal('interval'),
      days: z.number().int().min(1).max(365).describe('Every this many days after last done'),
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
  .describe(
    'When it is due. once: on one day, then done. interval: every N days counted from when it was last done ("every 3 days"). weekly: on these weekdays ("Mondays and Thursdays"). monthly: on a day of the month.'
  )

const CHORE_RESULT =
  'Each chore has its uri (hh://…), assignee (null: anyone), schedule and scheduleText, nextDue (YYYY-MM-DD, null when a one-off is done), status (overdue, today, upcoming, done) and lastDone.'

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
      description: `List active chores by next due day. ${CHORE_RESULT}`,
      inputSchema: {
        due: z
          .enum(['overdue', 'today', 'within', 'all'])
          .default('within')
          .describe(
            'overdue: due before today. today: due today. within: due within withinDays (overdue included). all: every chore, done one-offs included.'
          ),
        withinDays: z.number().int().min(0).max(366).default(7),
        assignee: z
          .string()
          .optional()
          .describe('Only chores assigned to this person id, or "anyone" for unassigned ones'),
        includeArchived: z.boolean().default(false),
      },
      annotations: { readOnlyHint: true },
    },
    handler((filter) => listChores(filter, today()))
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
        schedule,
        nextDue: day()
          .optional()
          .describe(
            'When it is first due, if not the schedule\'s next day (today for "every N days")'
          ),
      },
      annotations: { readOnlyHint: false, idempotentHint: false },
    },
    handler((input) => createChore(input, actor, today()))
  )

  server.registerTool(
    'update_chore',
    {
      description:
        "Change a chore: only what is given changes. A new schedule recomputes the next due day unless nextDue is given; nextDue alone moves this occurrence. Notes are the user's: don't drop what they wrote.",
      inputSchema: {
        id: choreId(),
        title: z.string().trim().min(1).max(200).optional(),
        notes: z.string().max(2000).nullable().optional(),
        assignee: personId().nullable().optional().describe('A person id; null for anyone'),
        schedule: schedule.optional(),
        nextDue: day().optional(),
      },
      annotations: { readOnlyHint: false, idempotentHint: true },
    },
    handler(({ id, ...changes }) => updateChore(id, changes, today()))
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
        'Skip this occurrence of a recurring chore: its next due day moves to the following occurrence, and nothing is recorded as done.',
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
}

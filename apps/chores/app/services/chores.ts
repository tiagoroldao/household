import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import { linkFor, listPeople, type Actor, type LinkSummary } from '@household/kit'
import env from '#start/env'
import Chore from '#models/chore'
import Completion from '#models/completion'
import RuleError from '#exceptions/rule_error'
import { assertPerson, personRefs } from '#services/people'
import { addDays } from '#shared/days'
import {
  describeDue,
  describeSchedule,
  dueAfterCompletion,
  dueAfterSkip,
  dueStatus,
  firstDue,
  normalizeSchedule,
  type Schedule,
} from '#shared/schedules'
import type {
  AssigneeGroup,
  ChoreDetailView,
  ChoreHistory,
  ChoreView,
  CompletionView,
  TodayBoard,
} from '#shared/views'

/**
 * Chores, their schedules, completions and skips (GLOSSARY.md). Every
 * date-relative function takes `today` (YYYY-MM-DD) so tests don't depend
 * on the day they run.
 */

const APP_ID = () => env.get('HOUSEHOLD_APP_ID')

/** How far ahead the Today page looks */
export const UPCOMING_DAYS = 7
const HISTORY_ON_CHORE = 20

/** The household's day, in the server's time zone (TZ) */
export function today() {
  return DateTime.now().toISODate()!
}

export async function findChore(id: number) {
  const chore = await Chore.find(id)
  if (!chore) throw new Exception(`No chore with id ${id}`, { status: 404, code: 'E_NOT_FOUND' })
  return chore
}

// ---------- views ----------

async function lastCompletions(choreIds: number[]) {
  if (!choreIds.length) return new Map<number, Completion>()
  const rows = await Completion.query()
    .whereIn('chore_id', choreIds)
    .orderBy('day', 'desc')
    .orderBy('id', 'desc')
  const last = new Map<number, Completion>()
  for (const row of rows) if (!last.has(row.choreId)) last.set(row.choreId, row)
  return last
}

export async function choreViews(chores: Chore[], day: string): Promise<ChoreView[]> {
  const last = await lastCompletions(chores.map((c) => c.id))
  const ref = await personRefs([
    ...chores.map((c) => c.assignee),
    ...[...last.values()].map((c) => c.personId),
  ])
  return chores.map((chore) => {
    const done = last.get(chore.id)
    return {
      id: chore.id,
      uri: linkFor(APP_ID(), 'chore', chore.id),
      title: chore.title,
      notes: chore.notes,
      assignee: ref(chore.assignee),
      schedule: chore.schedule,
      scheduleText: describeSchedule(chore.schedule),
      nextDue: chore.nextDue,
      status: dueStatus(chore.nextDue, day),
      dueText: describeDue(chore.nextDue, day),
      archived: chore.archivedAt !== null,
      lastDone: done ? { day: done.day, by: ref(done.personId)! } : null,
      createdAt: chore.createdAt.toISO()!,
    }
  })
}

export async function choreView(chore: Chore, day: string) {
  const [view] = await choreViews([chore], day)
  return view
}

async function completionViews(completions: Completion[]): Promise<CompletionView[]> {
  const choreIds = [...new Set(completions.map((c) => c.choreId))]
  const chores = choreIds.length ? await Chore.query().whereIn('id', choreIds) : []
  const titles = new Map(chores.map((c) => [c.id, c.title]))
  const ref = await personRefs(completions.flatMap((c) => [c.personId, c.recordedBy]))
  return completions.map((c) => ({
    id: c.id,
    chore: {
      id: c.choreId,
      uri: linkFor(APP_ID(), 'chore', c.choreId),
      title: titles.get(c.choreId) ?? '',
    },
    by: ref(c.personId)!,
    day: c.day,
    note: c.note,
    recordedBy: ref(c.recordedBy),
  }))
}

// ---------- reading ----------

export type ChoreFilter = {
  /** overdue: before today; today: due today; within: due within `withinDays` (overdue included); all: any */
  due?: 'overdue' | 'today' | 'within' | 'all'
  withinDays?: number
  /** A person id, or "anyone" for chores assigned to no one */
  assignee?: string
  includeArchived?: boolean
}

export async function listChores(filter: ChoreFilter, day: string) {
  const query = Chore.query().orderByRaw('next_due is null, next_due asc, title asc')
  if (!filter.includeArchived) query.whereNull('archived_at')
  switch (filter.due ?? 'within') {
    case 'overdue':
      query.where('next_due', '<', day)
      break
    case 'today':
      query.where('next_due', day)
      break
    case 'within':
      query.where('next_due', '<=', addDays(day, filter.withinDays ?? UPCOMING_DAYS))
      break
  }
  if (filter.assignee === 'anyone') query.whereNull('assignee')
  else if (filter.assignee) query.where('assignee', filter.assignee)
  return choreViews(await query, day)
}

export async function getChore(id: number, day: string): Promise<ChoreDetailView> {
  const chore = await findChore(id)
  const history = await Completion.query()
    .where('chore_id', id)
    .orderBy('day', 'desc')
    .orderBy('id', 'desc')
    .limit(HISTORY_ON_CHORE)
  return { ...(await choreView(chore, day)), history: await completionViews(history) }
}

export async function choreHistory(
  filter: { personId?: string; choreId?: number; from?: string; to?: string },
  day: string
): Promise<ChoreHistory> {
  if (filter.personId) await assertPerson(filter.personId)
  if (filter.choreId) await findChore(filter.choreId)
  const to = filter.to ?? day
  const from = filter.from ?? addDays(to, -30)
  const query = Completion.query()
    .whereBetween('day', [from, to])
    .orderBy('day', 'desc')
    .orderBy('id', 'desc')
  if (filter.personId) query.where('person_id', filter.personId)
  if (filter.choreId) query.where('chore_id', filter.choreId)
  const completions = await completionViews(await query)
  const counts = new Map<string, { person: CompletionView['by']; count: number }>()
  for (const c of completions) {
    const entry = counts.get(c.by.id) ?? { person: c.by, count: 0 }
    entry.count++
    counts.set(c.by.id, entry)
  }
  const byPerson = [...counts.values()].sort((a, b) => b.count - a.count)
  return { from, to, byPerson, completions }
}

/** Overdue, due today, and due in the next days, of active chores */
export async function todayBoard(day: string): Promise<TodayBoard> {
  const chores = await listChores({ due: 'within', withinDays: UPCOMING_DAYS }, day)
  return {
    today: day,
    overdue: chores.filter((c) => c.status === 'overdue'),
    dueToday: chores.filter((c) => c.status === 'today'),
    upcoming: chores.filter((c) => c.status === 'upcoming'),
  }
}

/** Active chores by assignee: anyone's first, then each person in the hub's order */
export async function choresByAssignee(day: string): Promise<AssigneeGroup[]> {
  const chores = await listChores({ due: 'all' }, day)
  const people = await listPeople()
  const order = (id: string | undefined) => {
    if (!id) return -1
    const index = people.findIndex((p) => p.id === id)
    return index === -1 ? people.length : index
  }
  const groups = new Map<string, AssigneeGroup>()
  for (const chore of chores) {
    const key = chore.assignee?.id ?? ''
    if (!groups.has(key)) groups.set(key, { assignee: chore.assignee, chores: [] })
    groups.get(key)!.chores.push(chore)
  }
  return [...groups.values()].sort((a, b) => order(a.assignee?.id) - order(b.assignee?.id))
}

export async function archivedChores(day: string) {
  const chores = await Chore.query().whereNotNull('archived_at').orderBy('title')
  return choreViews(chores, day)
}

// ---------- writing ----------

export type ChoreInput = {
  title: string
  notes?: string | null
  /** A person id; null: anyone */
  assignee?: string | null
  schedule: Schedule
  /** When it is first due; by default from the schedule (today for "every N days") */
  nextDue?: string | null
}

export async function createChore(input: ChoreInput, actor: Actor, day: string) {
  if (input.assignee) await assertPerson(input.assignee)
  const schedule = normalizeSchedule(input.schedule)
  const chore = await Chore.create({
    title: input.title.trim(),
    notes: input.notes?.trim() || null,
    assignee: input.assignee || null,
    schedule,
    nextDue: schedule.kind === 'once' ? schedule.day : (input.nextDue ?? firstDue(schedule, day)),
    archivedAt: null,
    createdBy: actor.personId,
  })
  return choreView(chore, day)
}

/**
 * Changes what is given. A new schedule recomputes the next due day
 * (from the last completion for "every N days"), unless `nextDue` is
 * given too; for a once chore, its day is its next due day.
 */
export async function updateChore(id: number, changes: Partial<ChoreInput>, day: string) {
  const chore = await findChore(id)
  if (changes.assignee) await assertPerson(changes.assignee)
  if (changes.title !== undefined) chore.title = changes.title.trim()
  if (changes.notes !== undefined) chore.notes = changes.notes?.trim() || null
  if (changes.assignee !== undefined) chore.assignee = changes.assignee || null

  if (changes.schedule) {
    const schedule = normalizeSchedule(changes.schedule)
    chore.schedule = schedule
    if (schedule.kind === 'once') {
      chore.nextDue = schedule.day
    } else if (changes.nextDue) {
      chore.nextDue = changes.nextDue
    } else if (schedule.kind === 'interval') {
      const [last] = await Completion.query().where('chore_id', id).orderBy('day', 'desc').limit(1)
      chore.nextDue = last ? addDays(last.day, schedule.days) : firstDue(schedule, day)
    } else {
      chore.nextDue = firstDue(schedule, day)
    }
  } else if (changes.nextDue) {
    chore.nextDue = changes.nextDue
    if (chore.schedule.kind === 'once') chore.schedule = { kind: 'once', day: changes.nextDue }
  }
  await chore.save()
  return choreView(chore, day)
}

export type CompletionInput = {
  /** Who did it; the actor by default */
  personId?: string | null
  /** YYYY-MM-DD; today by default */
  day?: string | null
  note?: string | null
}

/**
 * Records that someone did the chore, and moves its next due day (a once
 * chore becomes done). Recording an older completion than the latest
 * keeps the due day where it is.
 */
export async function completeChore(id: number, input: CompletionInput, actor: Actor, day: string) {
  const chore = await findChore(id)
  if (chore.archivedAt) throw new RuleError(`"${chore.title}" is archived: restore it first.`)
  if (chore.schedule.kind === 'once' && !chore.nextDue) {
    throw new RuleError(`"${chore.title}" was a one-off and is already done.`)
  }
  const personId = input.personId || actor.personId
  if (!personId) throw new RuleError('Say who did it: a person id from the household.')
  await assertPerson(personId)
  const doneOn = input.day || day
  if (doneOn > day) throw new RuleError(`${doneOn} is in the future: record it once it's done.`)

  const completion = await db.transaction(async (trx) => {
    const later = await Completion.query({ client: trx })
      .where('chore_id', id)
      .where('day', '>', doneOn)
      .first()
    const created = await Completion.create(
      {
        choreId: id,
        personId,
        day: doneOn,
        note: input.note?.trim() || null,
        recordedBy: actor.personId && actor.personId !== personId ? actor.personId : null,
      },
      { client: trx }
    )
    if (!later) {
      chore.useTransaction(trx)
      chore.nextDue = dueAfterCompletion(chore.schedule, { due: chore.nextDue, day: doneOn })
      await chore.save()
    }
    return created
  })
  const [view] = await completionViews([completion])
  return { completion: view, chore: await choreView(chore, day) }
}

/** Moves the next due day to the following occurrence, without a completion */
export async function skipChore(id: number, day: string) {
  const chore = await findChore(id)
  if (chore.archivedAt) throw new RuleError(`"${chore.title}" is archived: restore it first.`)
  if (chore.schedule.kind === 'once') {
    throw new RuleError(`"${chore.title}" is a one-off: change its day or archive it instead.`)
  }
  const skipped = chore.nextDue
  chore.nextDue = dueAfterSkip(chore.schedule, { due: chore.nextDue, today: day })
  await chore.save()
  return { skipped, chore: await choreView(chore, day) }
}

/** Archived chores leave the lists and keep their history; restoring brings them back */
export async function archiveChore(id: number, archived: boolean, day: string) {
  const chore = await findChore(id)
  chore.archivedAt = archived ? (chore.archivedAt ?? DateTime.now()) : null
  await chore.save()
  return choreView(chore, day)
}

/** Deletes the chore and its history */
export async function deleteChore(id: number) {
  const chore = await findChore(id)
  await chore.delete()
}

/** A chore as a link summary (standard, section 4) */
export async function summarizeChore(id: string, _actor: Actor): Promise<LinkSummary | null> {
  const chore = await Chore.find(Number(id))
  if (!chore) return null
  const view = await choreView(chore, today())
  const who = view.assignee ? `${view.assignee.name}, ` : ''
  return {
    uri: view.uri,
    type: 'chore',
    title: view.title,
    summary: `${who}${view.scheduleText}; ${view.nextDue ? `due ${view.dueText}` : 'done'}`,
    date: view.nextDue,
    people: view.assignee ? [view.assignee.id] : [],
    url: `${env.get('APP_URL')}/chores/${chore.id}`,
  }
}

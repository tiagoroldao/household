import { DateTime } from 'luxon'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import { Exception } from '@adonisjs/core/exceptions'
import { linkFor, listPeople, type Actor, type LinkSummary } from '@household/kit'
import env from '#start/env'
import Category from '#models/category'
import Chore from '#models/chore'
import Completion from '#models/completion'
import RuleError from '#exceptions/rule_error'
import { assertPerson, personRefs } from '#services/people'
import { addDays } from '#shared/days'
import {
  countsFromLastDone,
  describeDue,
  describeSchedule,
  describeWindow,
  dueAfterCompletion,
  dueAfterSkip,
  dueStatus,
  dueWindow,
  firstDue,
  normalizeSchedule,
  type DueStatus,
  type Schedule,
} from '#shared/schedules'
import { normaliseTag, normaliseTags, tagsProblem } from '#shared/tags'
import type {
  AssigneeGroup,
  CategoryRef,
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

async function tagsOf(choreIds: number[]) {
  const tags = new Map<number, string[]>()
  if (!choreIds.length) return tags
  const rows = await db.from('chore_tags').whereIn('chore_id', choreIds).orderBy('tag')
  for (const row of rows) tags.set(row.chore_id, [...(tags.get(row.chore_id) ?? []), row.tag])
  return tags
}

async function categoriesOf(chores: Chore[]) {
  const ids = [...new Set(chores.map((c) => c.categoryId).filter((id): id is number => !!id))]
  const categories = ids.length ? await Category.query().whereIn('id', ids) : []
  const byId = new Map(categories.map((c) => [c.id, { id: c.id, name: c.name }]))
  return (id: number | null): CategoryRef | null => (id ? (byId.get(id) ?? null) : null)
}

export async function choreViews(chores: Chore[], day: string): Promise<ChoreView[]> {
  const ids = chores.map((c) => c.id)
  const last = await lastCompletions(ids)
  const tags = await tagsOf(ids)
  const category = await categoriesOf(chores)
  const ref = await personRefs([
    ...chores.map((c) => c.assignee),
    ...[...last.values()].map((c) => c.personId),
  ])
  return chores.map((chore) => {
    const completion = last.get(chore.id)
    // A completion, or the day given without one, whichever is later
    const done =
      chore.lastDone && (!completion || chore.lastDone > completion.day)
        ? { day: chore.lastDone, by: null }
        : completion
          ? { day: completion.day, by: ref(completion.personId)! }
          : null
    const window = dueWindow(chore.schedule, chore.nextDue, day)
    return {
      id: chore.id,
      uri: linkFor(APP_ID(), 'chore', chore.id),
      title: chore.title,
      notes: chore.notes,
      assignee: ref(chore.assignee),
      category: category(chore.categoryId),
      tags: tags.get(chore.id) ?? [],
      schedule: chore.schedule,
      scheduleText: describeSchedule(chore.schedule),
      noticeDays: chore.noticeDays,
      nextDue: chore.nextDue,
      status: dueStatus(chore.nextDue, day, chore.noticeDays),
      dueText: describeDue(chore.nextDue, day),
      window,
      windowText: window ? describeWindow(done?.day ?? null, window.due, day) : null,
      archived: chore.archivedAt !== null,
      lastDone: done,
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
  /**
   * overdue: before today; today: due today; soon: needing attention
   * (within its days of notice); within: due within `withinDays` (overdue
   * included); all: any
   */
  due?: 'overdue' | 'today' | 'soon' | 'within' | 'all'
  withinDays?: number
  /** A person id, or "anyone" for chores assigned to no one */
  assignee?: string
  /** A category id, or "none" for uncategorised chores */
  category?: number | 'none'
  /** Chores with this tag (normalised here) */
  tag?: string
  includeArchived?: boolean
}

export async function listChores(filter: ChoreFilter, day: string) {
  const query = Chore.query().orderByRaw('next_due is null, next_due asc, title asc')
  if (!filter.includeArchived) query.whereNull('archived_at')
  if (filter.category === 'none') query.whereNull('category_id')
  else if (filter.category) query.where('category_id', filter.category)
  if (filter.tag) {
    const tag = normaliseTag(filter.tag)
    query.whereIn('id', db.from('chore_tags').where('tag', tag).select('chore_id'))
  }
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
  const views = await choreViews(await query, day)
  return filter.due === 'soon' ? views.filter((c) => c.status === 'soon') : views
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

/**
 * Of active chores: overdue, due today, needing attention (however far
 * ahead their notice reaches), and the others due in the next days
 */
export async function todayBoard(day: string): Promise<TodayBoard> {
  const chores = await listChores({ due: 'all' }, day)
  const having = (status: DueStatus) => chores.filter((c) => c.status === status)
  const until = addDays(day, UPCOMING_DAYS)
  return {
    today: day,
    overdue: having('overdue'),
    dueToday: having('today'),
    soon: having('soon'),
    upcoming: having('upcoming').filter((c) => c.nextDue! <= until),
  }
}

/** Active chores by assignee: anyone's first, then each person in the hub's order */
export async function choresByAssignee(
  day: string,
  filter: Pick<ChoreFilter, 'category' | 'tag'> = {}
): Promise<AssigneeGroup[]> {
  const chores = await listChores({ ...filter, due: 'all' }, day)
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

/** Every tag in use, alphabetically (suggestions in the form) */
export async function allTags(): Promise<string[]> {
  const rows = await db.from('chore_tags').distinct('tag').orderBy('tag')
  return rows.map((r) => r.tag)
}

// ---------- writing ----------

export type ChoreInput = {
  title: string
  notes?: string | null
  /** A person id; null: anyone */
  assignee?: string | null
  /** A category id; null: uncategorised */
  categoryId?: number | null
  /** Normalised here; replaces the chore's tags */
  tags?: string[]
  schedule: Schedule
  /** Days before the due day it needs attention; 0: on the due day */
  noticeDays?: number
  /** When it is first due; by default from the schedule (today for one counted from when last done) */
  nextDue?: string | null
  /** Counted from when it was last done: that day, when known (YYYY-MM-DD, not in the future) */
  lastDone?: string | null
}

async function checkReferences(input: Partial<ChoreInput>, day: string) {
  if (input.assignee) await assertPerson(input.assignee)
  if (input.categoryId) {
    const category = await Category.find(input.categoryId)
    if (!category) throw new RuleError(`No category with id ${input.categoryId}.`)
  }
  if (input.lastDone && input.lastDone > day) {
    throw new RuleError(`${input.lastDone} is in the future: last done can't be after today.`)
  }
  if (input.tags) {
    const problem = tagsProblem(normaliseTags(input.tags))
    if (problem) throw new RuleError(problem)
  }
}

async function saveTags(choreId: number, tags: string[], trx: TransactionClientContract) {
  await trx.from('chore_tags').where('chore_id', choreId).delete()
  const clean = normaliseTags(tags)
  if (clean.length) {
    await trx.table('chore_tags').multiInsert(clean.map((tag) => ({ chore_id: choreId, tag })))
  }
}

/**
 * The next due day of a new schedule, and the schedule as stored. A
 * fixed rhythm starts from the due day given, or keeps its anchor, or
 * starts today; counted from when it was last done, it is one period
 * after `lastDone`.
 */
function placeSchedule(
  input: Schedule,
  { nextDue, lastDone, day }: { nextDue?: string | null; lastDone?: string | null; day: string }
) {
  if (input.kind === 'once') return { schedule: input, nextDue: input.day }
  const schedule = normalizeSchedule(input, nextDue || day)
  if (nextDue) return { schedule, nextDue }
  return { schedule, nextDue: firstDue(schedule, day, lastDone) }
}

export async function createChore(input: ChoreInput, actor: Actor, day: string) {
  await checkReferences(input, day)
  const placed = placeSchedule(input.schedule, { ...input, day })
  const chore = await db.transaction(async (trx) => {
    const created = await Chore.create(
      {
        title: input.title.trim(),
        notes: input.notes?.trim() || null,
        assignee: input.assignee || null,
        categoryId: input.categoryId || null,
        schedule: placed.schedule,
        noticeDays: input.noticeDays ?? 0,
        nextDue: placed.nextDue,
        lastDone: input.lastDone || null,
        archivedAt: null,
        createdBy: actor.personId,
      },
      { client: trx }
    )
    if (input.tags) await saveTags(created.id, input.tags, trx)
    return created
  })
  return choreView(chore, day)
}

/** The same rule, whatever the anchor (editing a chore's title shouldn't move its rhythm) */
function sameRule(a: Schedule, b: Schedule) {
  const rule = (s: Schedule) => JSON.stringify({ ...normalizeSchedule(s), anchor: undefined })
  return rule(a) === rule(b)
}

/**
 * Changes what is given. A new schedule recomputes the next due day
 * (from the last completion when counted from when it was last done),
 * unless `nextDue` is given too; for a once chore, its day is its next
 * due day. The same schedule again (the form sends it every time) keeps
 * its rhythm; with `nextDue: null` its due day follows the schedule again.
 */
export async function updateChore(id: number, changes: Partial<ChoreInput>, day: string) {
  const chore = await findChore(id)
  await checkReferences(changes, day)
  if (changes.title !== undefined) chore.title = changes.title.trim()
  if (changes.notes !== undefined) chore.notes = changes.notes?.trim() || null
  if (changes.assignee !== undefined) chore.assignee = changes.assignee || null
  if (changes.categoryId !== undefined) chore.categoryId = changes.categoryId || null
  if (changes.noticeDays !== undefined) chore.noticeDays = changes.noticeDays
  if (changes.lastDone) chore.lastDone = changes.lastDone

  const same = changes.schedule ? sameRule(changes.schedule, chore.schedule) : true
  const followSchedule = changes.nextDue === null && changes.schedule?.kind !== 'once'
  if (changes.schedule && (!same || followSchedule)) {
    // The same rule keeps its anchor: only the due day is placed again
    const schedule = same ? chore.schedule : changes.schedule
    let lastDone = changes.lastDone
    if (!lastDone && countsFromLastDone(schedule)) {
      const [last] = await Completion.query().where('chore_id', id).orderBy('day', 'desc').limit(1)
      lastDone = [last?.day, chore.lastDone].filter(Boolean).sort().at(-1)
    }
    const placed = placeSchedule(schedule, { nextDue: changes.nextDue, lastDone, day })
    chore.schedule = placed.schedule
    chore.nextDue = placed.nextDue
  } else if (changes.nextDue) {
    chore.nextDue = changes.nextDue
    if (chore.schedule.kind === 'once') chore.schedule = { kind: 'once', day: changes.nextDue }
  }
  await db.transaction(async (trx) => {
    chore.useTransaction(trx)
    await chore.save()
    if (changes.tags) await saveTags(chore.id, changes.tags, trx)
  })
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

/**
 * Moves the next due day to the following occurrence, without a
 * completion. Counted from when it was last done, it means "checked, not
 * needed yet": the period restarts from today.
 */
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

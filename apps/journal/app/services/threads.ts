import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import { linkFor, personNames, type Actor, type LinkSummary } from '@household/kit'
import env from '#start/env'
import Entry from '#models/entry'
import Thread from '#models/thread'
import { visibleEntries, visibleThreads, viewerOf, type Viewer } from '#services/visibility'
import { checkLinks, checkPeople, entryViews, today } from '#services/entries'
import type { Facet, Visibility } from '#shared/entries'
import type { ThreadDetail, ThreadFilters, ThreadStatus, ThreadView } from '#shared/views'

/**
 * Threads: the entries about one episode (a fever, a move, a trip), from
 * whoever writes them (GLOSSARY.md). A thread is shared work: anyone who
 * may see it adds entries to it, changes it, closes or reopens it; only
 * who opened it changes its visibility, marks it extracted or deletes it.
 * Each entry keeps its own author and visibility.
 */

const APP_ID = () => env.get('HOUSEHOLD_APP_ID')

export type ThreadInput = {
  title: string
  facet?: Facet
  visibility?: Visibility
  people?: string[]
  startDay?: string | null
  notes?: string | null
}

export type ThreadChanges = Partial<ThreadInput> & {
  status?: ThreadStatus
  /** The last day; closing without one uses the latest entry's day */
  endDay?: string | null
}

function notFound(id: number | string) {
  return new Exception(`No thread ${id}`, { status: 404, code: 'E_NOT_FOUND' })
}

function opener(actor: Actor) {
  if (!actor.personId) {
    throw new Exception('Opening a thread needs a member with a person in the household', {
      status: 403,
    })
  }
  return actor.personId
}

function ownThread(thread: Thread, actor: Actor, what: string) {
  if (thread.createdBy !== actor.personId) {
    throw new Exception(`Only who opened a thread may ${what}`, { status: 403 })
  }
}

async function threadViews(threads: Thread[], viewer: Viewer): Promise<ThreadView[]> {
  if (!threads.length) return []
  // Counted over the entries the viewer may see: others' private ones don't show, even as a number
  const stats = await visibleEntries(viewer)
    .whereIn(
      'entries.thread_id',
      threads.map((t) => t.id)
    )
    .groupBy('entries.thread_id')
    .select('entries.thread_id')
    .count('* as count')
    .max('entries.day as last_day')
  const byThread = new Map(
    stats.map((s) => [
      s.threadId,
      { count: Number(s.$extras.count), lastDay: s.$extras.last_day as string | null },
    ])
  )
  const names = await personNames([...new Set(threads.flatMap((t) => [t.createdBy, ...t.people]))])
  return threads.map((thread) => ({
    id: thread.id,
    uri: linkFor(APP_ID(), 'thread', thread.id),
    createdBy: thread.createdBy,
    title: thread.title,
    facet: thread.facet as Facet,
    visibility: thread.visibility as Visibility,
    people: thread.people,
    status: thread.status as ThreadStatus,
    startDay: thread.startDay,
    endDay: thread.endDay,
    notes: thread.notes,
    extractedTo: thread.extractedTo,
    entryCount: byThread.get(thread.id)?.count ?? 0,
    lastDay: byThread.get(thread.id)?.lastDay ?? null,
    names: Object.fromEntries([thread.createdBy, ...thread.people].map((id) => [id, names[id]])),
    createdAt: thread.createdAt.toISO()!,
    updatedAt: thread.updatedAt?.toISO() ?? null,
  }))
}

async function threadView(thread: Thread, viewer: Viewer) {
  const [view] = await threadViews([thread], viewer)
  return view
}

async function findVisible(id: number, viewer: Viewer) {
  const thread = await visibleThreads(viewer).where('threads.id', id).first()
  if (!thread) throw notFound(id)
  return thread
}

/** Threads the actor may see: open ones first, then by latest start */
export async function listThreads(
  actor: Actor,
  filters: ThreadFilters = {},
  limit = 100
): Promise<ThreadView[]> {
  const viewer = await viewerOf(actor)
  const query = visibleThreads(viewer)
  if (filters.status) query.where('threads.status', filters.status)
  if (filters.facet) query.where('threads.facet', filters.facet)
  if (filters.person) {
    query.whereRaw('exists (select 1 from json_each(threads.people) where value = ?)', [
      filters.person,
    ])
  }
  const threads = await query
    .orderByRaw("threads.status = 'closed'")
    .orderBy('threads.start_day', 'desc')
    .orderBy('threads.id', 'desc')
    .limit(limit)
  return threadViews(threads, viewer)
}

/** A thread and its entries the actor may see, oldest first */
export async function getThread(id: number, actor: Actor): Promise<ThreadDetail> {
  const viewer = await viewerOf(actor)
  const thread = await findVisible(id, viewer)
  const entries = await visibleEntries(viewer)
    .where('entries.thread_id', thread.id)
    .orderBy('entries.day')
    .orderByRaw('entries.at is null, entries.at')
    .orderBy('entries.id')
  return { ...(await threadView(thread, viewer)), entries: await entryViews(entries, viewer) }
}

export async function openThread(input: ThreadInput, actor: Actor): Promise<ThreadView> {
  const createdBy = opener(actor)
  const thread = await Thread.create({
    createdBy,
    title: input.title.trim(),
    facet: input.facet ?? 'other',
    visibility: input.visibility ?? 'private',
    people: await checkPeople(input.people ?? []),
    status: 'open',
    startDay: input.startDay || today(),
    endDay: null,
    notes: input.notes?.trim() || null,
    extractedTo: null,
  })
  return threadView(thread, await viewerOf(actor))
}

export async function updateThread(
  id: number,
  changes: ThreadChanges,
  actor: Actor
): Promise<ThreadView> {
  const viewer = await viewerOf(actor)
  const thread = await findVisible(id, viewer)
  if (changes.visibility !== undefined && changes.visibility !== thread.visibility) {
    ownThread(thread, actor, 'change who sees it')
    thread.visibility = changes.visibility
  }
  if (changes.title !== undefined && changes.title.trim()) thread.title = changes.title.trim()
  if (changes.facet !== undefined) thread.facet = changes.facet
  if (changes.people !== undefined) thread.people = await checkPeople(changes.people)
  if (changes.startDay) thread.startDay = changes.startDay
  if (changes.notes !== undefined) thread.notes = changes.notes?.trim() || null
  if (changes.endDay !== undefined) thread.endDay = changes.endDay || null
  if (changes.status === 'closed' && thread.status !== 'closed') {
    thread.status = 'closed'
    if (!thread.endDay) {
      const last = await Entry.query().where('thread_id', thread.id).max('day as last_day').first()
      thread.endDay = (last?.$extras.last_day as string | null) ?? today()
    }
  } else if (changes.status === 'open' && thread.status !== 'open') {
    thread.status = 'open'
    if (changes.endDay === undefined) thread.endDay = null
  }
  await thread.save()
  return threadView(thread, viewer)
}

/** Delete a thread; its entries stay, in no thread */
export async function deleteThread(id: number, actor: Actor) {
  const thread = await findVisible(id, await viewerOf(actor))
  ownThread(thread, actor, 'delete it')
  await db.transaction(async (trx) => {
    await Entry.query({ client: trx }).where('thread_id', thread.id).update({ thread_id: null })
    thread.useTransaction(trx)
    await thread.delete()
  })
}

export async function markThreadExtracted(id: number, to: string | null, actor: Actor) {
  const viewer = await viewerOf(actor)
  const thread = await findVisible(id, viewer)
  ownThread(thread, actor, 'mark it extracted')
  thread.extractedTo = to ? checkLinks([to])[0] : null
  await thread.save()
  return threadView(thread, viewer)
}

/** Threads by id, for an export: those the actor may see */
export async function threadsById(ids: number[], actor: Actor) {
  if (!ids.length) return []
  const viewer = await viewerOf(actor)
  return threadViews(await visibleThreads(viewer).whereIn('threads.id', ids), viewer)
}

/** A thread as a link summary (standard, section 4); null when not the actor's to see */
export async function summarizeThread(id: string, actor: Actor): Promise<LinkSummary | null> {
  const threadId = Number(id)
  if (!Number.isInteger(threadId)) return null
  const viewer = await viewerOf(actor)
  const thread = await visibleThreads(viewer).where('threads.id', threadId).first()
  if (!thread) return null
  const view = await threadView(thread, viewer)
  const span = view.endDay ? `${view.startDay} to ${view.endDay}` : `since ${view.startDay}`
  return {
    uri: view.uri,
    type: 'thread',
    title: view.title,
    summary: `${view.entryCount} entries, ${span}${view.status === 'open' ? ' (open)' : ''}`,
    date: view.startDay,
    people: view.people,
    url: `${env.get('APP_URL')}/threads/${thread.id}`,
  }
}

import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import {
  linkFor,
  listPeople,
  parseLink,
  personNames,
  type Actor,
  type LinkSummary,
} from '@household/kit'
import { DateTime } from 'luxon'
import env from '#start/env'
import Entry from '#models/entry'
import Fact from '#models/fact'
import type Thread from '#models/thread'
import { visibleEntries, visibleThreads, viewerOf, type Viewer } from '#services/visibility'
import { linksInBody, normaliseTags, type Facet, type Visibility } from '#shared/entries'
import { checkFactData, describeFact, factType, followEntry } from '#shared/facts'
import type {
  EntryFilters,
  EntrySummary,
  EntryView,
  FactView,
  PersonOption,
  TagCount,
  ThreadRef,
  ThreadStatus,
} from '#shared/views'

/**
 * Entries and their facts, and the journal's per-record boundary: an entry
 * is seen by whom its visibility says (app/services/visibility.ts),
 * everywhere (pages, MCP tools, link summaries), and only its author
 * changes it. An entry the actor may not see is reported as missing, so
 * its existence doesn't leak.
 */

const APP_ID = () => env.get('HOUSEHOLD_APP_ID')

/** A fact as given: its type's data, about a person, at a day and time */
export type FactInput = {
  type: string
  person?: string | null
  /** The entry's day when left out */
  day?: string | null
  at?: string | null
  data: Record<string, unknown>
}

export type EntryInput = {
  day?: string | null
  at?: string | null
  title?: string | null
  body: string
  /** The thread's facet, or other, when left out */
  facet?: Facet
  visibility?: Visibility
  people?: string[]
  tags?: string[]
  /** Links to add besides those in the body */
  links?: string[]
  /** The thread it belongs to; null: none */
  threadId?: number | null
  facts?: FactInput[]
}

export type EntryChanges = Partial<EntryInput>

export function today() {
  return DateTime.now().toISODate()!
}

function notFound(id: number | string) {
  return new Exception(`No entry ${id}`, { status: 404, code: 'E_NOT_FOUND' })
}

function invalid(message: string) {
  return new Exception(message, { status: 422 })
}

function authorOf(actor: Actor) {
  if (!actor.personId) {
    throw new Exception('Writing an entry needs a member with a person in the household', {
      status: 403,
    })
  }
  return actor.personId
}

function factView(fact: Fact): FactView {
  return {
    id: fact.id,
    type: fact.type,
    label: factType(fact.type)?.label ?? fact.type,
    person: fact.person,
    day: fact.day,
    at: fact.at,
    data: fact.data,
    text: describeFact(fact.type, fact.data),
  }
}

/** Entries as views: their facts, and their threads when the viewer may see them */
export async function entryViews(entries: Entry[], viewer: Viewer): Promise<EntryView[]> {
  if (!entries.length) return []
  const ids = entries.map((e) => e.id)
  const facts = await Fact.query()
    .whereIn('entry_id', ids)
    .orderBy('day')
    .orderByRaw('at is null, at')
    .orderBy('id')
  const threadIds = [...new Set(entries.map((e) => e.threadId).filter((id) => id !== null))]
  const threads = threadIds.length
    ? await visibleThreads(viewer).whereIn('threads.id', threadIds)
    : []
  const threadRefs = new Map<number, ThreadRef>(
    threads.map((t) => [
      t.id,
      {
        id: t.id,
        uri: linkFor(APP_ID(), 'thread', t.id),
        title: t.title,
        status: t.status as ThreadStatus,
      },
    ])
  )
  const people = (entry: Entry, own: Fact[]) => [
    entry.author,
    ...entry.people,
    ...own.flatMap((f) => (f.person ? [f.person] : [])),
  ]
  const names = await personNames([
    ...new Set(
      entries.flatMap((e) =>
        people(
          e,
          facts.filter((f) => f.entryId === e.id)
        )
      )
    ),
  ])
  return entries.map((entry) => {
    const own = facts.filter((f) => f.entryId === entry.id)
    return {
      id: entry.id,
      uri: linkFor(APP_ID(), 'entry', entry.id),
      author: entry.author,
      day: entry.day,
      at: entry.at,
      title: entry.title,
      body: entry.body,
      facet: entry.facet as Facet,
      visibility: entry.visibility as Visibility,
      people: entry.people,
      tags: entry.tags,
      links: entry.links,
      facts: own.map(factView),
      thread: entry.threadId ? (threadRefs.get(entry.threadId) ?? null) : null,
      extractedTo: entry.extractedTo,
      names: Object.fromEntries(people(entry, own).map((id) => [id, names[id]])),
      createdAt: entry.createdAt.toISO()!,
      updatedAt: entry.updatedAt?.toISO() ?? null,
    }
  })
}

/** An entry for a list a model reads: everything but the body, which becomes an excerpt */
export function entrySummary(view: EntryView): EntrySummary {
  const { body, ...rest } = view
  const text = body.replace(/\s+/g, ' ').trim()
  return { ...rest, excerpt: text.length > 200 ? `${text.slice(0, 199)}…` : text }
}

async function entryView(entry: Entry, viewer: Viewer) {
  const [view] = await entryViews([entry], viewer)
  return view
}

function filtered(viewer: Viewer, filters: EntryFilters) {
  const query = visibleEntries(viewer)
  if (filters.from) query.where('entries.day', '>=', filters.from)
  if (filters.to) query.where('entries.day', '<=', filters.to)
  if (filters.visibility) query.where('entries.visibility', filters.visibility)
  if (filters.facet) query.where('entries.facet', filters.facet)
  if (filters.threadId !== undefined) query.where('entries.thread_id', filters.threadId)
  if (filters.extracted === true) query.whereNotNull('entries.extracted_to')
  if (filters.extracted === false) query.whereNull('entries.extracted_to')
  if (filters.person) {
    // About the person: in the entry's people, or a fact about them
    query.whereRaw(
      `(exists (select 1 from json_each(entries.people) where value = ?)
        or exists (select 1 from facts where facts.entry_id = entries.id and facts.person = ?))`,
      [filters.person, filters.person]
    )
  }
  if (filters.tag) {
    const [tag] = normaliseTags([filters.tag])
    query.whereRaw('exists (select 1 from json_each(entries.tags) where value = ?)', [tag ?? ''])
  }
  if (filters.factType) {
    query.whereRaw(
      `exists (select 1 from facts where facts.entry_id = entries.id
        and (facts.type = ? or facts.type like ?))`,
      [filters.factType, `${filters.factType}.%`]
    )
  }
  return query
}

/** Entries the actor may see, newest day first */
export async function listEntries(
  actor: Actor,
  filters: EntryFilters = {},
  limit = 100
): Promise<EntryView[]> {
  const viewer = await viewerOf(actor)
  const entries = await filtered(viewer, filters)
    .orderBy('entries.day', 'desc')
    .orderByRaw('entries.at is null, entries.at desc')
    .orderBy('entries.id', 'desc')
    .limit(limit)
  return entryViews(entries, viewer)
}

async function findVisible(id: number, viewer: Viewer) {
  const entry = await visibleEntries(viewer).where('entries.id', id).first()
  if (!entry) throw notFound(id)
  return entry
}

export async function getEntry(id: number, actor: Actor): Promise<EntryView> {
  const viewer = await viewerOf(actor)
  return entryView(await findVisible(id, viewer), viewer)
}

/** Words found in the title, body, tags or facts (every word must appear) */
export async function searchEntries(
  actor: Actor,
  text: string,
  filters: EntryFilters = {},
  limit = 50
) {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const viewer = await viewerOf(actor)
  const query = filtered(viewer, filters)
  for (const word of words) {
    const pattern = `%${word.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    query.where((q) => {
      q.whereRaw(`entries.title like ? escape '\\'`, [pattern])
        .orWhereRaw(`entries.body like ? escape '\\'`, [pattern])
        .orWhereRaw(`entries.tags like ? escape '\\'`, [pattern])
        .orWhereRaw(
          `exists (select 1 from facts where facts.entry_id = entries.id
            and (facts.data like ? escape '\\' or facts.type like ? escape '\\'))`,
          [pattern, pattern]
        )
    })
  }
  const entries = await query
    .orderBy('entries.day', 'desc')
    .orderBy('entries.id', 'desc')
    .limit(limit)
  return entryViews(entries, viewer)
}

/** The tags of the entries the actor may see, most used first */
export async function listTags(actor: Actor): Promise<TagCount[]> {
  const entries = await visibleEntries(await viewerOf(actor)).select('entries.tags')
  const counts = new Map<string, number>()
  for (const tag of entries.flatMap((e) => e.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** The household's people, for choosing who an entry is about */
export async function peopleOptions(): Promise<PersonOption[]> {
  const people = await listPeople()
  return people.map((p) => ({ id: p.id, name: p.name, isChild: p.isChild }))
}

export async function checkPeople(ids: string[]) {
  const unique = [...new Set(ids)]
  if (!unique.length) return unique
  const people = await listPeople()
  const known = new Set(people.map((p) => p.id))
  const unknown = unique.filter((id) => !known.has(id))
  if (unknown.length) throw invalid(`Unknown person id: ${unknown.join(', ')}`)
  return unique
}

export function checkLinks(links: string[]) {
  const bad = links.filter((uri) => !parseLink(uri))
  if (bad.length) throw invalid(`Not an hh:// link: ${bad.join(', ')}`)
  return links.map((uri) => uri.trim())
}

/**
 * The links in the body, then the explicit ones, each once. The kit's
 * `linksIn` would keep a full stop ending a sentence as part of the link,
 * so the body is read with `linksInBody`.
 */
function allLinks(body: string, explicit: string[]) {
  return [...new Set([...linksInBody(body).filter((uri) => parseLink(uri)), ...explicit])]
}

/** A thread an entry may join: one the author may see */
async function threadFor(id: number, viewer: Viewer): Promise<Thread> {
  const thread = await visibleThreads(viewer).where('threads.id', id).first()
  if (!thread) throw invalid(`No thread ${id}`)
  return thread
}

type CheckedFact = {
  type: string
  person: string | null
  day: string
  at: string | null
  data: Record<string, string | number>
}

/**
 * Facts checked against their types. A fact about a person names them,
 * or is about the entry's one person; with none or several, the model is
 * asked to say who.
 */
async function checkFacts(facts: FactInput[], entry: { day: string; people: string[] }) {
  const problems: string[] = []
  const checked: CheckedFact[] = []
  for (const [i, fact] of facts.entries()) {
    const spec = factType(fact.type)
    const result = checkFactData(fact.type, fact.data ?? {})
    if ('problems' in result) {
      problems.push(...result.problems.map((p) => `facts[${i}]: ${p}`))
      continue
    }
    let person = fact.person || null
    if (!person && spec?.aboutPerson) {
      if (entry.people.length === 1) person = entry.people[0]
      else {
        problems.push(
          `facts[${i}]: ${fact.type} is about a person: give its person (the entry is about ${entry.people.length ? 'several' : 'no one'})`
        )
        continue
      }
    }
    checked.push({
      type: fact.type,
      person,
      day: fact.day || entry.day,
      at: fact.at || null,
      data: result.data,
    })
  }
  if (problems.length) throw invalid(problems.join('; '))
  await checkPeople(checked.flatMap((f) => (f.person ? [f.person] : [])))
  return checked
}

export async function writeEntry(input: EntryInput, actor: Actor): Promise<EntryView> {
  const author = authorOf(actor)
  const viewer = await viewerOf(actor)
  const thread = input.threadId ? await threadFor(input.threadId, viewer) : null
  const day = input.day || today()
  const people = await checkPeople(input.people ?? [])
  const facts = await checkFacts(input.facts ?? [], { day, people })
  const links = allLinks(input.body, checkLinks(input.links ?? []))

  const entry = await db.transaction(async (trx) => {
    const created = await Entry.create(
      {
        author,
        day,
        at: input.at || null,
        title: input.title?.trim() || null,
        body: input.body,
        facet: input.facet ?? (thread?.facet as Facet | undefined) ?? 'other',
        visibility: input.visibility ?? 'private',
        people,
        tags: normaliseTags(input.tags ?? []),
        links,
        threadId: thread?.id ?? null,
        extractedTo: null,
      },
      { client: trx }
    )
    if (facts.length) {
      await Fact.createMany(
        facts.map((f) => ({ ...f, entryId: created.id })),
        { client: trx }
      )
    }
    return created
  })
  return entryView(entry, viewer)
}

function ownEntry(entry: Entry, actor: Actor, verb: string) {
  if (entry.author !== actor.personId) {
    throw new Exception(`Only its author may ${verb} an entry`, { status: 403 })
  }
}

/** Only the author changes an entry; fields left out stay as they are, `facts` replaces them */
export async function updateEntry(
  id: number,
  changes: EntryChanges,
  actor: Actor
): Promise<EntryView> {
  const viewer = await viewerOf(actor)
  const entry = await findVisible(id, viewer)
  ownEntry(entry, actor, 'change')
  const before = { day: entry.day, people: [...entry.people] }
  // Links added explicitly survive a new body; those from the old body go with it
  const fromOldBody = new Set(linksInBody(entry.body))
  const explicit =
    changes.links !== undefined
      ? checkLinks(changes.links)
      : entry.links.filter((uri) => !fromOldBody.has(uri))

  if (changes.day !== undefined) entry.day = changes.day || entry.day
  if (changes.at !== undefined) entry.at = changes.at || null
  if (changes.title !== undefined) entry.title = changes.title?.trim() || null
  if (changes.body !== undefined) entry.body = changes.body
  if (changes.facet !== undefined) entry.facet = changes.facet
  if (changes.visibility !== undefined) entry.visibility = changes.visibility
  if (changes.people !== undefined) entry.people = await checkPeople(changes.people)
  if (changes.tags !== undefined) entry.tags = normaliseTags(changes.tags)
  if (changes.threadId !== undefined) {
    const thread = changes.threadId ? await threadFor(changes.threadId, viewer) : null
    entry.threadId = thread?.id ?? null
  }
  entry.links = allLinks(entry.body, explicit)
  const facts =
    changes.facts !== undefined
      ? await checkFacts(changes.facts, { day: entry.day, people: entry.people })
      : null

  await db.transaction(async (trx) => {
    entry.useTransaction(trx)
    await entry.save()
    if (!facts) await followFacts(entry, before, trx)
    if (facts) {
      await Fact.query({ client: trx }).where('entry_id', entry.id).delete()
      if (facts.length) {
        await Fact.createMany(
          facts.map((f) => ({ ...f, entryId: entry.id })),
          { client: trx }
        )
      }
    }
  })
  return entryView(entry, viewer)
}

/** The entry's facts that took its day or person, moved with it (followEntry) */
async function followFacts(
  entry: Entry,
  before: { day: string; people: string[] },
  trx: TransactionClientContract
) {
  if (before.day === entry.day && before.people.join() === entry.people.join()) return
  const facts = await Fact.query({ client: trx }).where('entry_id', entry.id)
  const moved = followEntry(
    facts.map((f) => ({ fact: f, day: f.day, person: f.person })),
    before,
    entry
  )
  for (const { fact, day, person } of moved) {
    if (fact.day === day && fact.person === person) continue
    fact.merge({ day, person })
    fact.useTransaction(trx)
    await fact.save()
  }
}

export async function deleteEntry(id: number, actor: Actor) {
  const entry = await findVisible(id, await viewerOf(actor))
  ownEntry(entry, actor, 'delete')
  // Its facts go with it (ON DELETE CASCADE)
  await entry.delete()
}

/**
 * Note that an entry became a record in another app (or no longer is,
 * with null): the entry stays, pointing at where its data now lives.
 */
export async function markEntryExtracted(id: number, to: string | null, actor: Actor) {
  const viewer = await viewerOf(actor)
  const entry = await findVisible(id, viewer)
  ownEntry(entry, actor, 'mark')
  entry.extractedTo = to ? checkLinks([to])[0] : null
  await entry.save()
  return entryView(entry, viewer)
}

/** May the actor change this entry (pages show the edit button) */
export function isAuthor(view: EntryView, actor: Actor) {
  return view.author === actor.personId
}

/** An entry as a link summary (standard, section 4); null when not the actor's to see */
export async function summarizeEntry(id: string, actor: Actor): Promise<LinkSummary | null> {
  const entryId = Number(id)
  if (!Number.isInteger(entryId)) return null
  const viewer = await viewerOf(actor)
  const entry = await visibleEntries(viewer).where('entries.id', entryId).first()
  if (!entry) return null
  const view = await entryView(entry, viewer)
  const firstLine = view.body.split('\n').find((line) => line.trim()) ?? ''
  return {
    uri: view.uri,
    type: 'entry',
    title: view.title ?? `Entry of ${view.day}`,
    summary: firstLine.length > 140 ? `${firstLine.slice(0, 139)}…` : firstLine,
    date: view.day,
    people: [view.author, ...view.people.filter((p) => p !== view.author)],
    url: `${env.get('APP_URL')}/entries/${entry.id}`,
  }
}

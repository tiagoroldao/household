import { Exception } from '@adonisjs/core/exceptions'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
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
import { linksInBody, normaliseTags, type Visibility } from '#shared/entries'
import type { EntryFilters, EntryView, PersonOption, TagCount } from '#shared/views'

/**
 * Entries, and the journal's per-record boundary: a private entry is its
 * author's only, everywhere (pages, MCP tools, link summaries). Every read
 * here goes through `visibleTo`, and only the author changes an entry.
 * An entry the actor may not see is reported as missing, so its existence
 * doesn't leak.
 */

const APP_ID = () => env.get('HOUSEHOLD_APP_ID')

export type EntryInput = {
  day?: string | null
  title?: string | null
  body: string
  visibility?: Visibility
  people?: string[]
  tags?: string[]
  /** Links to add besides those in the body */
  links?: string[]
}

export type EntryChanges = Partial<EntryInput>

function today() {
  return DateTime.now().toISODate()!
}

type EntryQuery = ModelQueryBuilderContract<typeof Entry, Entry>

/** Household entries, and the actor's own */
function visibleTo(query: EntryQuery, actor: Actor) {
  return query.where((q) => {
    q.where('visibility', 'household')
    if (actor.personId) q.orWhere('author', actor.personId)
  })
}

function notFound(id: number | string) {
  return new Exception(`No entry ${id}`, { status: 404, code: 'E_NOT_FOUND' })
}

function authorOf(actor: Actor) {
  if (!actor.personId) {
    throw new Exception('Writing an entry needs a member with a person in the household', {
      status: 403,
    })
  }
  return actor.personId
}

export async function entryViews(entries: Entry[]): Promise<EntryView[]> {
  const ids = [...new Set(entries.flatMap((e) => [e.author, ...e.people]))]
  const names = await personNames(ids)
  return entries.map((entry) => {
    const own = [entry.author, ...entry.people]
    return {
      id: entry.id,
      uri: linkFor(APP_ID(), 'entry', entry.id),
      author: entry.author,
      day: entry.day,
      title: entry.title,
      body: entry.body,
      visibility: entry.visibility as Visibility,
      people: entry.people,
      tags: entry.tags,
      links: entry.links,
      names: Object.fromEntries(own.map((id) => [id, names[id]])),
      createdAt: entry.createdAt.toISO()!,
      updatedAt: entry.updatedAt?.toISO() ?? null,
    }
  })
}

async function entryView(entry: Entry) {
  const [view] = await entryViews([entry])
  return view
}

/** Entries the actor may see, newest day first */
export async function listEntries(
  actor: Actor,
  filters: EntryFilters = {},
  limit = 100
): Promise<EntryView[]> {
  const query = visibleTo(Entry.query(), actor)
  if (filters.from) query.where('day', '>=', filters.from)
  if (filters.to) query.where('day', '<=', filters.to)
  if (filters.visibility) query.where('visibility', filters.visibility)
  if (filters.person) {
    query.whereRaw('exists (select 1 from json_each(entries.people) where value = ?)', [
      filters.person,
    ])
  }
  if (filters.tag) {
    const [tag] = normaliseTags([filters.tag])
    query.whereRaw('exists (select 1 from json_each(entries.tags) where value = ?)', [tag ?? ''])
  }
  const entries = await query.orderBy('day', 'desc').orderBy('id', 'desc').limit(limit)
  return entryViews(entries)
}

async function findVisible(id: number, actor: Actor) {
  const entry = await visibleTo(Entry.query(), actor).where('id', id).first()
  if (!entry) throw notFound(id)
  return entry
}

export async function getEntry(id: number, actor: Actor): Promise<EntryView> {
  return entryView(await findVisible(id, actor))
}

/** Words found in the title, body or tags (every word must appear) */
export async function searchEntries(actor: Actor, text: string, limit = 50) {
  const words = text.split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const query = visibleTo(Entry.query(), actor)
  for (const word of words) {
    const pattern = `%${word.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    query.where((q) => {
      q.whereRaw(`title like ? escape '\\'`, [pattern])
        .orWhereRaw(`body like ? escape '\\'`, [pattern])
        .orWhereRaw(`tags like ? escape '\\'`, [pattern])
    })
  }
  const entries = await query.orderBy('day', 'desc').orderBy('id', 'desc').limit(limit)
  return entryViews(entries)
}

/** The tags of the entries the actor may see, most used first */
export async function listTags(actor: Actor): Promise<TagCount[]> {
  const entries = await visibleTo(Entry.query(), actor).select('tags')
  const counts = new Map<string, number>()
  for (const tag of entries.flatMap((e) => e.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

/** The household's people, for choosing who an entry is about */
export async function peopleOptions(): Promise<PersonOption[]> {
  const people = await listPeople()
  return people.map((p) => ({ id: p.id, name: p.name }))
}

async function checkPeople(ids: string[]) {
  const unique = [...new Set(ids)]
  if (!unique.length) return unique
  const people = await listPeople()
  const known = new Set(people.map((p) => p.id))
  const unknown = unique.filter((id) => !known.has(id))
  if (unknown.length) {
    throw new Exception(`Unknown person id: ${unknown.join(', ')}`, { status: 422 })
  }
  return unique
}

function checkLinks(links: string[]) {
  const bad = links.filter((uri) => !parseLink(uri))
  if (bad.length) {
    throw new Exception(`Not an hh:// link: ${bad.join(', ')}`, { status: 422 })
  }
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

export async function writeEntry(input: EntryInput, actor: Actor): Promise<EntryView> {
  const author = authorOf(actor)
  const entry = await Entry.create({
    author,
    day: input.day || today(),
    title: input.title?.trim() || null,
    body: input.body,
    visibility: input.visibility ?? 'private',
    people: await checkPeople(input.people ?? []),
    tags: normaliseTags(input.tags ?? []),
    links: allLinks(input.body, checkLinks(input.links ?? [])),
  })
  return entryView(entry)
}

/** Only the author changes an entry; fields left out stay as they are */
export async function updateEntry(
  id: number,
  changes: EntryChanges,
  actor: Actor
): Promise<EntryView> {
  const entry = await findVisible(id, actor)
  if (entry.author !== actor.personId) {
    throw new Exception('Only its author may change an entry', { status: 403 })
  }
  // Links added explicitly survive a new body; those from the old body go with it
  const fromOldBody = new Set(linksInBody(entry.body))
  const explicit =
    changes.links !== undefined
      ? checkLinks(changes.links)
      : entry.links.filter((uri) => !fromOldBody.has(uri))

  if (changes.day !== undefined) entry.day = changes.day || entry.day
  if (changes.title !== undefined) entry.title = changes.title?.trim() || null
  if (changes.body !== undefined) entry.body = changes.body
  if (changes.visibility !== undefined) entry.visibility = changes.visibility
  if (changes.people !== undefined) entry.people = await checkPeople(changes.people)
  if (changes.tags !== undefined) entry.tags = normaliseTags(changes.tags)
  entry.links = allLinks(entry.body, explicit)
  await entry.save()
  return entryView(entry)
}

export async function deleteEntry(id: number, actor: Actor) {
  const entry = await findVisible(id, actor)
  if (entry.author !== actor.personId) {
    throw new Exception('Only its author may delete an entry', { status: 403 })
  }
  await entry.delete()
}

/** May the actor change this entry (pages show the edit button) */
export function isAuthor(view: EntryView, actor: Actor) {
  return view.author === actor.personId
}

/** An entry as a link summary (standard, section 4); null when not the actor's to see */
export async function summarizeEntry(id: string, actor: Actor): Promise<LinkSummary | null> {
  const entryId = Number(id)
  if (!Number.isInteger(entryId)) return null
  const entry = await visibleTo(Entry.query(), actor).where('id', entryId).first()
  if (!entry) return null
  const view = await entryView(entry)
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

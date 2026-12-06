import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import { listPeople, type Actor } from '@household/kit'
import Entry from '#models/entry'
import Thread from '#models/thread'

/**
 * Who may see an entry or a thread (GLOSSARY.md, Visibility): household
 * ones, adults' ones when the reader isn't a child, and their own. Every
 * read of entries and threads starts from these queries, so the boundary
 * holds for pages, MCP tools and link summaries alike.
 */

export type Viewer = { personId: string | null; adult: boolean }

/** Whether the actor is an adult comes from the hub's people (isChild) */
export async function viewerOf(actor: Actor): Promise<Viewer> {
  if (!actor.personId) return { personId: null, adult: false }
  try {
    const people = await listPeople()
    const person = people.find((p) => p.id === actor.personId)
    return { personId: actor.personId, adult: Boolean(person && !person.isChild) }
  } catch {
    // The hub unreachable: show less rather than fail or show too much
    return { personId: actor.personId, adult: false }
  }
}

function visibleWhere<M extends LucidModel>(
  query: ModelQueryBuilderContract<M, InstanceType<M>>,
  viewer: Viewer,
  table: string,
  ownColumn: string
) {
  return query.where((q) => {
    q.where(`${table}.visibility`, 'household')
    if (viewer.adult) q.orWhere(`${table}.visibility`, 'adults')
    if (viewer.personId) q.orWhere(`${table}.${ownColumn}`, viewer.personId)
  })
}

export function visibleEntries(viewer: Viewer) {
  return visibleWhere(Entry.query(), viewer, 'entries', 'author')
}

export function visibleThreads(viewer: Viewer) {
  return visibleWhere(Thread.query(), viewer, 'threads', 'created_by')
}

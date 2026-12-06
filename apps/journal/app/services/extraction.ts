import { parseLink, type Actor } from '@household/kit'
import { Exception } from '@adonisjs/core/exceptions'
import env from '#start/env'
import { listEntries, markEntryExtracted } from '#services/entries'
import { markThreadExtracted, threadsById } from '#services/threads'
import type { EntryFilters } from '#shared/views'

/**
 * Moving records out of the journal into an app made for them, when the
 * member asks (docs/adr/0001-facets-facts-threads.md): an export of
 * entries with their facts and threads, then a mark on each, so the entry
 * stays and points at where its data now lives.
 */

/** Entries the actor may see, oldest first, full, with the threads they belong to */
export async function exportEntries(actor: Actor, filters: EntryFilters, limit = 500) {
  const newestFirst = await listEntries(actor, filters, limit)
  const entries = newestFirst.reverse()
  const threadIds = [...new Set(entries.flatMap((e) => (e.thread ? [e.thread.id] : [])))]
  return {
    filters,
    count: entries.length,
    truncated: entries.length === limit,
    entries,
    threads: await threadsById(threadIds, actor),
  }
}

/** Mark a journal entry or thread (by its hh://journal/… uri) as moved to `to`, or not moved (null) */
export async function markExtracted(uri: string, to: string | null, actor: Actor) {
  const link = parseLink(uri)
  const appId = env.get('HOUSEHOLD_APP_ID')
  const id = Number(link?.id)
  if (!link || link.app !== appId || !Number.isInteger(id)) {
    throw new Exception(`Not a journal entry or thread: ${uri}`, { status: 422 })
  }
  if (to && parseLink(to)?.app === appId) {
    throw new Exception('Extracted to another app, not to the journal', { status: 422 })
  }
  if (link.type === 'entry') return markEntryExtracted(id, to, actor)
  if (link.type === 'thread') return markThreadExtracted(id, to, actor)
  throw new Exception(`Not a journal entry or thread: ${uri}`, { status: 422 })
}

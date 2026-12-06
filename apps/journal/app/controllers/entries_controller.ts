import type { HttpContext } from '@adonisjs/core/http'
import { errors } from '@vinejs/vine'
import {
  deleteEntry,
  getEntry,
  isAuthor,
  listEntries,
  listTags,
  peopleOptions,
  updateEntry,
  writeEntry,
} from '#services/entries'
import { listThreads } from '#services/threads'
import { entryFiltersValidator, entryValidator } from '#validators/entries'
import { parseTags } from '#shared/entries'
import type { Actor } from '@household/kit'
import type { EntryView } from '#shared/views'

/** Threads an entry may join: the open ones, and its own even when closed */
async function threadOptions(actor: Actor, entry?: EntryView) {
  const open = await listThreads(actor, { status: 'open' })
  const own = entry?.thread
  const options = open.map((t) => ({ id: t.id, title: t.title }))
  if (own && !open.some((t) => t.id === own.id)) options.push({ id: own.id, title: own.title })
  return options
}

/** The form sends every fact it has: none means none left */
function formFacts<F extends { data?: Record<string, string | null> }>(facts: F[] | undefined) {
  return (facts ?? []).map((f) => ({ ...f, data: f.data ?? {} }))
}

/**
 * A fact the entries service refuses (a required field left out, a fact
 * whose person is unclear) comes back as the form's error on its facts,
 * keeping what the member typed; other refusals go on as they are.
 */
async function withFactErrors<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if ((error as { status?: number }).status === 422 && message.startsWith('facts[')) {
      throw new errors.E_VALIDATION_ERROR([{ field: 'facts', message, rule: 'facts' }])
    }
    throw error
  }
}

/** The journal's pages; who may see what is decided in the entries service */
export default class EntriesController {
  async index({ inertia, request, actor }: HttpContext) {
    const { tag, person, facet } = await request.validateUsing(entryFiltersValidator, {
      data: request.qs(),
    })
    const filters = {
      tag: tag ?? undefined,
      person: person ?? undefined,
      facet: facet ?? undefined,
    }
    return inertia.render('entries/index', {
      entries: await listEntries(actor!, filters, 200),
      filters,
      tags: await listTags(actor!),
      people: await peopleOptions(),
    })
  }

  async create({ inertia, request, actor }: HttpContext) {
    const threadId = Number(request.qs().thread) || null
    return inertia.render('entries/new', {
      people: await peopleOptions(),
      threads: await threadOptions(actor!),
      threadId,
    })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const { tags, facts, ...input } = await request.validateUsing(entryValidator)
    const entry = await withFactErrors(() =>
      writeEntry({ ...input, tags: parseTags(tags), facts: formFacts(facts) }, actor!)
    )
    session.flash('success', 'Written')
    return response.redirect().toRoute('entries.show', { id: entry.id })
  }

  async show({ inertia, params, actor }: HttpContext) {
    const entry = await getEntry(Number(params.id), actor!)
    return inertia.render('entries/show', { entry, mine: isAuthor(entry, actor!) })
  }

  async edit({ inertia, params, actor }: HttpContext) {
    const entry = await getEntry(Number(params.id), actor!)
    return inertia.render('entries/edit', {
      entry,
      people: await peopleOptions(),
      threads: await threadOptions(actor!, entry),
    })
  }

  async update({ request, response, session, params, actor }: HttpContext) {
    const { tags, facts, ...input } = await request.validateUsing(entryValidator)
    await withFactErrors(() =>
      updateEntry(
        Number(params.id),
        { ...input, people: input.people ?? [], tags: parseTags(tags), facts: formFacts(facts) },
        actor!
      )
    )
    session.flash('success', 'Saved')
    return response.redirect().toRoute('entries.show', { id: params.id })
  }

  async destroy({ params, response, session, actor }: HttpContext) {
    await deleteEntry(Number(params.id), actor!)
    session.flash('success', 'Deleted')
    return response.redirect().toRoute('entries.index')
  }
}

import type { HttpContext } from '@adonisjs/core/http'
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
import { entryFiltersValidator, entryValidator } from '#validators/entries'
import { parseTags } from '#shared/entries'

/** The journal's pages; who may see what is decided in the entries service */
export default class EntriesController {
  async index({ inertia, request, actor }: HttpContext) {
    const { tag, person } = await request.validateUsing(entryFiltersValidator, {
      data: request.qs(),
    })
    const filters = { tag: tag ?? undefined, person: person ?? undefined }
    return inertia.render('entries/index', {
      entries: await listEntries(actor!, filters, 200),
      filters,
      tags: await listTags(actor!),
      people: await peopleOptions(),
    })
  }

  async create({ inertia }: HttpContext) {
    return inertia.render('entries/new', { people: await peopleOptions() })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const { tags, ...input } = await request.validateUsing(entryValidator)
    const entry = await writeEntry({ ...input, tags: parseTags(tags) }, actor!)
    session.flash('success', 'Written')
    return response.redirect().toRoute('entries.show', { id: entry.id })
  }

  async show({ inertia, params, actor }: HttpContext) {
    const entry = await getEntry(Number(params.id), actor!)
    return inertia.render('entries/show', { entry, mine: isAuthor(entry, actor!) })
  }

  async edit({ inertia, params, actor }: HttpContext) {
    return inertia.render('entries/edit', {
      entry: await getEntry(Number(params.id), actor!),
      people: await peopleOptions(),
    })
  }

  async update({ request, response, session, params, actor }: HttpContext) {
    const { tags, ...input } = await request.validateUsing(entryValidator)
    await updateEntry(
      Number(params.id),
      { ...input, people: input.people ?? [], tags: parseTags(tags) },
      actor!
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

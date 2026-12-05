import type { HttpContext } from '@adonisjs/core/http'
import {
  allTags,
  archiveChore,
  archivedChores,
  choresByAssignee,
  completeChore,
  createChore,
  deleteChore,
  getChore,
  skipChore,
  today,
  todayBoard,
  updateChore,
} from '#services/chores'
import { listCategories } from '#services/categories'
import { peopleOptions } from '#services/people'
import {
  archiveValidator,
  choreFromForm,
  choreValidator,
  completionValidator,
} from '#validators/chores'
import type { ChoreListFilter } from '#shared/views'
import { normaliseTag } from '#shared/tags'
import { countsFromLastDone } from '#shared/schedules'

/** The chores list's filter, from the query string: ?category=<id>|none&tag=<tag> */
function listFilter(qs: Record<string, unknown>): ChoreListFilter {
  const category = typeof qs.category === 'string' ? qs.category : ''
  const id = Number(category)
  const tag = typeof qs.tag === 'string' ? normaliseTag(qs.tag) : ''
  return {
    category: category === 'none' ? 'none' : Number.isInteger(id) && id > 0 ? id : null,
    tag: tag || null,
  }
}

/** What the chore form picks from: people, categories, and the tags in use */
async function formOptions() {
  return {
    people: await peopleOptions(),
    categories: await listCategories(),
    tags: await allTags(),
    today: today(),
  }
}

export default class ChoresController {
  async today({ inertia }: HttpContext) {
    return inertia.render('chores/today', {
      board: await todayBoard(today()),
      people: await peopleOptions(),
    })
  }

  async index({ inertia, request }: HttpContext) {
    const day = today()
    const filter = listFilter(request.qs())
    const filtered = filter.category !== null || filter.tag !== null
    return inertia.render('chores/index', {
      groups: await choresByAssignee(day, {
        category: filter.category ?? undefined,
        tag: filter.tag ?? undefined,
      }),
      archived: filtered ? [] : await archivedChores(day),
      filter,
      categories: await listCategories(),
      tags: await allTags(),
    })
  }

  async show({ inertia, params }: HttpContext) {
    return inertia.render('chores/show', {
      chore: await getChore(Number(params.id), today()),
      people: await peopleOptions(),
      today: today(),
    })
  }

  async create({ inertia }: HttpContext) {
    return inertia.render('chores/new', await formOptions())
  }

  async edit({ inertia, params }: HttpContext) {
    return inertia.render('chores/edit', {
      chore: await getChore(Number(params.id), today()),
      ...(await formOptions()),
    })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const input = await request.validateUsing(choreValidator)
    const chore = await createChore(choreFromForm(input, { creating: true }), actor!, today())
    session.flash('success', 'Chore added')
    return response.redirect().toRoute('chores.show', { id: chore.id })
  }

  async update({ request, response, session, params }: HttpContext) {
    const input = await request.validateUsing(choreValidator)
    const chore = await updateChore(
      Number(params.id),
      choreFromForm(input, { creating: false }),
      today()
    )
    session.flash('success', 'Saved')
    return response.redirect().toRoute('chores.show', { id: chore.id })
  }

  async complete({ request, response, session, params, actor }: HttpContext) {
    const input = await request.validateUsing(completionValidator)
    const { completion } = await completeChore(Number(params.id), input, actor!, today())
    session.flash('success', `${completion.chore.title}: done by ${completion.by.name}`)
    return response.redirect().back()
  }

  async skip({ response, session, params }: HttpContext) {
    const { chore } = await skipChore(Number(params.id), today())
    const done = countsFromLastDone(chore.schedule) ? 'Not needed yet' : 'Skipped'
    session.flash('success', `${done}; next ${chore.dueText}`)
    return response.redirect().back()
  }

  async archive({ request, response, session, params }: HttpContext) {
    const { archived } = await request.validateUsing(archiveValidator)
    await archiveChore(Number(params.id), archived, today())
    session.flash('success', archived ? 'Archived' : 'Restored')
    return response.redirect().back()
  }

  async destroy({ params, response, session }: HttpContext) {
    await deleteChore(Number(params.id))
    session.flash('success', 'Deleted')
    return response.redirect().toRoute('chores.index')
  }
}

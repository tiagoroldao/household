import type { HttpContext } from '@adonisjs/core/http'
import {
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
import { peopleOptions } from '#services/people'
import {
  archiveValidator,
  choreValidator,
  completionValidator,
  scheduleFromForm,
} from '#validators/chores'

export default class ChoresController {
  async today({ inertia }: HttpContext) {
    return inertia.render('chores/today', {
      board: await todayBoard(today()),
      people: await peopleOptions(),
    })
  }

  async index({ inertia }: HttpContext) {
    const day = today()
    return inertia.render('chores/index', {
      groups: await choresByAssignee(day),
      archived: await archivedChores(day),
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
    return inertia.render('chores/new', { people: await peopleOptions(), today: today() })
  }

  async edit({ inertia, params }: HttpContext) {
    return inertia.render('chores/edit', {
      chore: await getChore(Number(params.id), today()),
      people: await peopleOptions(),
      today: today(),
    })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const input = await request.validateUsing(choreValidator)
    const chore = await createChore(
      { ...input, schedule: scheduleFromForm(input) },
      actor!,
      today()
    )
    session.flash('success', 'Chore added')
    return response.redirect().toRoute('chores.show', { id: chore.id })
  }

  async update({ request, response, session, params }: HttpContext) {
    const input = await request.validateUsing(choreValidator)
    const chore = await updateChore(
      Number(params.id),
      { ...input, schedule: scheduleFromForm(input) },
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
    session.flash('success', `Skipped; next ${chore.dueText}`)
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

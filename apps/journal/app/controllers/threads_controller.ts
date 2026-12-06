import type { HttpContext } from '@adonisjs/core/http'
import { deleteThread, getThread, listThreads, openThread, updateThread } from '#services/threads'
import { peopleOptions } from '#services/entries'
import { threadFiltersValidator, threadStatusValidator, threadValidator } from '#validators/threads'

/** The threads pages; who may see and change what is decided in the threads service */
export default class ThreadsController {
  async index({ inertia, request, actor }: HttpContext) {
    const { status } = await request.validateUsing(threadFiltersValidator, { data: request.qs() })
    return inertia.render('threads/index', {
      threads: await listThreads(actor!, { status: status ?? undefined }, 200),
      status: status ?? null,
    })
  }

  async create({ inertia }: HttpContext) {
    return inertia.render('threads/new', { people: await peopleOptions() })
  }

  async store({ request, response, session, actor }: HttpContext) {
    const thread = await openThread(await request.validateUsing(threadValidator), actor!)
    session.flash('success', 'Thread opened')
    return response.redirect().toRoute('threads.show', { id: thread.id })
  }

  async show({ inertia, params, actor }: HttpContext) {
    const thread = await getThread(Number(params.id), actor!)
    return inertia.render('threads/show', { thread, mine: thread.createdBy === actor!.personId })
  }

  async update({ request, response, session, params, actor }: HttpContext) {
    const { status } = await request.validateUsing(threadStatusValidator)
    await updateThread(Number(params.id), { status }, actor!)
    session.flash('success', status === 'closed' ? 'Closed' : 'Reopened')
    return response.redirect().toRoute('threads.show', { id: params.id })
  }

  async destroy({ params, response, session, actor }: HttpContext) {
    await deleteThread(Number(params.id), actor!)
    session.flash('success', 'Thread deleted; its entries stay')
    return response.redirect().toRoute('threads.index')
  }
}

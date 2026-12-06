import vine from '@vinejs/vine'
import { FACETS, VISIBILITIES } from '#shared/entries'

const isoDay = () => vine.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** A thread from the new page */
export const threadValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(200),
  facet: vine.enum(FACETS),
  visibility: vine.enum(VISIBILITIES),
  people: vine.array(vine.string().trim().minLength(1)).optional(),
  startDay: isoDay().nullable().optional(),
  notes: vine.string().trim().maxLength(2000).nullable().optional(),
})

/** Closing or reopening a thread from its page */
export const threadStatusValidator = vine.create({
  status: vine.enum(['open', 'closed'] as const),
})

/** The filters of the threads page, from the query string */
export const threadFiltersValidator = vine.create({
  status: vine
    .enum(['open', 'closed'] as const)
    .nullable()
    .optional(),
})

import vine from '@vinejs/vine'
import { FACETS, TIME, VISIBILITIES } from '#shared/entries'

const isoDay = () => vine.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** An entry from the new and edit pages; tags come as text ("holiday, kids") */
export const entryValidator = vine.create({
  day: isoDay().nullable().optional(),
  at: vine.string().regex(TIME).nullable().optional(),
  title: vine.string().trim().maxLength(200).nullable().optional(),
  body: vine.string().trim().minLength(1).maxLength(50_000),
  facet: vine.enum(FACETS),
  visibility: vine.enum(VISIBILITIES),
  people: vine.array(vine.string().trim().minLength(1)).optional(),
  tags: vine.string().trim().maxLength(500).nullable().optional(),
  threadId: vine.number().withoutDecimals().positive().nullable().optional(),
  // The form's facts, all of them: none sent means none left. Their data
  // is checked against its type by the entries service.
  facts: vine
    .array(
      vine.object({
        type: vine.string().trim().minLength(1),
        person: vine.string().trim().nullable().optional(),
        day: isoDay().nullable().optional(),
        at: vine.string().regex(TIME).nullable().optional(),
        data: vine.record(vine.string().trim().nullable()).optional(),
      })
    )
    .maxLength(50)
    .optional(),
})

/** The filters of the entries page, from the query string */
export const entryFiltersValidator = vine.create({
  tag: vine.string().trim().maxLength(100).nullable().optional(),
  person: vine.string().trim().maxLength(100).nullable().optional(),
  facet: vine.enum(FACETS).nullable().optional(),
})

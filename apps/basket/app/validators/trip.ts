import vine from '@vinejs/vine'
import { TRIP_STATUSES } from '#shared/statuses'
import { id, isoDay, optionalText } from '#validators/fields'

export const createTripValidator = vine.create({
  storeId: id().nullable().optional(),
  shoppingListId: id().nullable().optional(),
  title: optionalText(),
})

export const updateTripValidator = vine.create({
  title: optionalText(),
  storeId: id().nullable().optional(),
  shoppingListId: id().nullable().optional(),
  date: isoDay().optional(),
  totalAmount: vine.number().min(0).nullable().optional(),
  status: vine.enum(TRIP_STATUSES).optional(),
  notes: optionalText(2000),
})

/** Receipt photos, one or more */
export const receiptUploadValidator = vine.create({
  photos: vine
    .array(vine.file({ size: '25mb', extnames: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'] }))
    .minLength(1)
    .maxLength(10),
})

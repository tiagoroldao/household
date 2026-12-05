import vine from '@vinejs/vine'

export const itemValidator = vine.create({
  title: vine.string().trim().minLength(1).maxLength(200),
  notes: vine.string().trim().maxLength(2000).optional(),
})

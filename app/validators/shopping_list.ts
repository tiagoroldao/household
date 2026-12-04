import vine from '@vinejs/vine'
import { id, optionalText } from '#validators/fields'

export const shoppingListValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
})

export const updateShoppingListValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120).optional(),
  archived: vine.boolean().optional(),
})

export const listItemValidator = vine.create({
  text: vine.string().trim().minLength(1).maxLength(255),
  productId: id().nullable().optional(),
  quantity: vine.number().positive().nullable().optional(),
  note: optionalText(),
})

export const updateListItemValidator = vine.create({
  text: vine.string().trim().minLength(1).maxLength(255).optional(),
  productId: id().nullable().optional(),
  quantity: vine.number().positive().nullable().optional(),
  note: optionalText(),
  checked: vine.boolean().optional(),
})

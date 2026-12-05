import vine from '@vinejs/vine'
import { SIZE_UNITS } from '#shared/statuses'
import { PRICE_BASES } from '#shared/unit_prices'
import { aliases, id, optionalText } from '#validators/fields'

export const storeValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  chain: optionalText(120),
  location: optionalText(),
  aliases: aliases(),
})

export const productValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  brand: optionalText(120),
  category: optionalText(120),
  sizeValue: vine.number().positive().nullable().optional(),
  sizeUnit: vine.enum(SIZE_UNITS).nullable().optional(),
  kindId: id().nullable().optional(),
  aliases: aliases(),
  notes: optionalText(2000),
})

export const productSearchValidator = vine.create({
  q: vine.string().trim().maxLength(120).optional(),
})

export const kindValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  basis: vine.enum(PRICE_BASES),
  brandMatters: vine.boolean().nullable().optional(),
  notes: optionalText(2000),
})

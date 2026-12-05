import vine from '@vinejs/vine'

/** Field rules reused by several validators */

export const isoDay = () => vine.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const optionalText = (max = 255) => vine.string().trim().maxLength(max).nullable().optional()

export const id = () => vine.number().withoutDecimals().positive()

export const aliases = () => vine.array(vine.string().trim().minLength(1).maxLength(255)).optional()

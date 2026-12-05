import vine from '@vinejs/vine'

const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(64)

/** Sign in */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/** A new household member: the first one at setup, the others from Settings */
export const memberValidator = vine.create({
  fullName: vine.string().trim().maxLength(120).nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

/** A new MCP access token */
export const accessTokenValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(80),
})

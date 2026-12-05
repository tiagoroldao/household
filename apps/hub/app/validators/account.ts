import vine from '@vinejs/vine'

const email = () => vine.string().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(64)

export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/** Making one's account from an invite */
export const acceptInviteValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  email: email().unique({ table: 'accounts', column: 'email' }),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

/** Someone in the household; to let them sign in, invite them */
export const personValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(120),
  isChild: vine.boolean().optional(),
})

/** An invite: for an existing person, or someone new by name */
export const inviteValidator = vine.create({
  personId: vine.string().optional(),
  name: vine.string().trim().maxLength(120).optional(),
  email: email().optional(),
  isAdmin: vine.boolean().optional(),
})

/** An MCP client, registered by an admin */
export const clientValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(80),
  // One per line
  redirectUris: vine.string().trim().minLength(1),
  authMethod: vine.enum(['client_secret_basic', 'client_secret_post', 'none'] as const),
})

export const appValidator = vine.create({
  url: vine.string().trim().url({ require_tld: false }),
})

export const personalTokenValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(80),
  // 'basket:read', 'journal:write', 'hub:read'…
  scopes: vine.array(vine.string().regex(/^[a-z][a-z0-9-]*:(read|write)$/)).minLength(1),
})

export const consentValidator = vine.create({
  // resource URL → none | read | write
  access: vine.record(vine.enum(['none', 'read', 'write'] as const)).optional(),
})

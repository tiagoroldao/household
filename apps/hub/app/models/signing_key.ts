import { SigningKeySchema } from '#database/schema'

/** The hub's private keys, as a JWK set: they sign tokens and are published at /oidc/jwks */
export default class SigningKey extends SigningKeySchema {}

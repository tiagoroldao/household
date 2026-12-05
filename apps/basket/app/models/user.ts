import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'

/**
 * A household member. Every member sees and edits the same household data;
 * an account exists to sign in to the web app and to own MCP access tokens.
 */
export default class User extends compose(UserSchema, withAuthFinder(hash)) {
  /**
   * Tokens for MCP clients, shown once when created (Settings).
   */
  static accessTokens = DbAccessTokensProvider.forModel(User, {
    prefix: 'bsk_',
    type: 'mcp',
  })

  get initials() {
    const [first, last] = this.fullName ? this.fullName.split(' ') : this.email.split('@')
    if (first && last) {
      return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase()
    }
    return `${first.slice(0, 2)}`.toUpperCase()
  }
}

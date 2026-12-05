import { AccessLogSchema } from '#database/schema'

/** One MCP call in the access log (GLOSSARY.md) */
export default class LoggedCall extends AccessLogSchema {
  static table = 'access_log'
}

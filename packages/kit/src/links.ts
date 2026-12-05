/**
 * Links between apps' records: `hh://<app>/<type>/<id>`
 * (docs/standards/household-app.md, section 4). Store the link, never a
 * copy of the record.
 */

export const LINK_SCHEME = 'hh'

export type Link = { app: string; type: string; id: string }

/** What reading a link returns */
export type LinkSummary = {
  uri: string
  type: string
  title: string
  summary?: string | null
  /** YYYY-MM-DD, or an ISO 8601 instant */
  date?: string | null
  /** Person ids */
  people?: string[]
  /** The record's page */
  url: string
}

const LINK = /^hh:\/\/([a-z][a-z0-9-]*)\/([a-z][a-z0-9_-]*)\/([^/?#\s]+)$/

export function linkFor(app: string, type: string, id: string | number): string {
  return `${LINK_SCHEME}://${app}/${type}/${encodeURIComponent(String(id))}`
}

export function parseLink(uri: string): Link | null {
  const match = LINK.exec(uri.trim())
  if (!match) return null
  return { app: match[1], type: match[2], id: decodeURIComponent(match[3]) }
}

/** Every link found in a text (a note can link to anything) */
export function linksIn(text: string): string[] {
  const found = text.match(/hh:\/\/[a-z][a-z0-9-]*\/[a-z][a-z0-9_-]*\/[^/?#\s)\]>"']+/g) ?? []
  // A sentence's closing punctuation isn't part of the link: "see hh://basket/trip/12."
  const trimmed = found.map((uri) => uri.replace(/[.,;:!?]+$/, ''))
  return [...new Set(trimmed)].filter((uri) => parseLink(uri))
}

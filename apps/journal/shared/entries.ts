/**
 * Entry rules both the server and the pages need (GLOSSARY.md): who may
 * see an entry, how tags are written, and the hh:// links in a body.
 */

export const VISIBILITIES = ['private', 'household'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: 'Private: only me',
  household: 'Household: every member',
}

/** Tags are lowercase, trimmed, without a leading #, each once */
export function normaliseTags(tags: string[]): string[] {
  const clean = tags.map((t) => t.trim().replace(/^#+/, '').trim().toLowerCase()).filter(Boolean)
  return [...new Set(clean)]
}

/** Tags typed as text in a form: "holiday, kids #school" */
export function parseTags(text: string | null | undefined): string[] {
  return normaliseTags((text ?? '').split(/[,\s]+/))
}

/**
 * An hh:// link in prose. Punctuation ending a sentence or a clause isn't
 * part of the link ("…see hh://basket/trip/12.").
 */
const LINK_IN_TEXT =
  /hh:\/\/[a-z][a-z0-9-]*\/[a-z][a-z0-9_-]*\/[^/?#\s)\]>"']*[^/?#\s)\]>"'.,;:!?]/g

/** The hh:// links written in a text, each once, in order */
export function linksInBody(body: string): string[] {
  return [...new Set(body.match(LINK_IN_TEXT) ?? [])]
}

export type BodySegment = { text: string; link: boolean }

/** A body cut into plain text and hh:// links, for showing links as links */
export function bodySegments(body: string): BodySegment[] {
  const segments: BodySegment[] = []
  let last = 0
  for (const match of body.matchAll(LINK_IN_TEXT)) {
    const start = match.index
    if (start > last) segments.push({ text: body.slice(last, start), link: false })
    segments.push({ text: match[0], link: true })
    last = start + match[0].length
  }
  if (last < body.length) segments.push({ text: body.slice(last), link: false })
  return segments
}

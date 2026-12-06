/**
 * Entry rules both the server and the pages need (GLOSSARY.md): who may
 * see an entry or a thread, the facets of life, how tags and times are
 * written, and the hh:// links in a body.
 */

export const VISIBILITIES = ['private', 'adults', 'household'] as const
export type Visibility = (typeof VISIBILITIES)[number]

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  private: 'Private: only me',
  adults: "Adults: members who aren't children",
  household: 'Household: every member',
}

/**
 * The facets of life an entry can be about: one per entry, from this list
 * only, so "everything about health" is one query and a facet can become
 * an app of its own (docs/adr/0001-facets-facts-threads.md). Tags stay
 * free for the rest.
 */
export const FACETS = [
  'health',
  'milestones',
  'school',
  'home',
  'travel',
  'work',
  'money',
  'social',
  'other',
] as const
export type Facet = (typeof FACETS)[number]

export const FACET_INFO: Record<Facet, { label: string; description: string }> = {
  health: {
    label: 'Health',
    description: 'Illness, symptoms, medication given, injuries, doctor visits, vaccines, growth',
  },
  milestones: {
    label: 'Milestones',
    description: "Firsts and turning points: a child's first steps or words, a lost tooth, a move",
  },
  school: { label: 'School', description: 'School and learning: meetings, results, events' },
  home: { label: 'Home', description: 'The house and its things: repairs, changes, appliances' },
  travel: { label: 'Travel', description: 'Trips, holidays and outings' },
  work: { label: 'Work', description: "Members' work and careers" },
  money: { label: 'Money', description: 'Big purchases, contracts, financial decisions' },
  social: { label: 'Social', description: 'Family and friends: visits, celebrations, news' },
  other: { label: 'Other', description: 'Anything else: daily life, thoughts, the day itself' },
}

/** A time of day, HH:MM (24 hours), in the member's own time zone */
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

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

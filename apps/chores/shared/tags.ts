/**
 * Tags (GLOSSARY.md: Tag): free words on a chore, any number of chores
 * per tag. Written one way so "Garden", " garden " and "GARDEN" are one
 * tag. Pure, used by the form too.
 */

export const MAX_TAG_LENGTH = 40
export const MAX_TAGS = 10

/** Trimmed, lower-case, inner spaces collapsed to one */
export function normaliseTag(tag: string) {
  return tag.trim().replace(/\s+/g, ' ').toLowerCase()
}

/** Each tag written the one way, empty ones dropped, each once, in the order given */
export function normaliseTags(tags: string[]): string[] {
  return [...new Set(tags.map(normaliseTag).filter(Boolean))]
}

/** Tags typed in a form, comma-separated: "garden, Outside" */
export function parseTags(text: string | null | undefined): string[] {
  return normaliseTags((text ?? '').split(','))
}

/** Why these (normalised) tags can't be kept, or null when they can */
export function tagsProblem(tags: string[]): string | null {
  const long = tags.find((t) => t.length > MAX_TAG_LENGTH)
  if (long) return `"${long}" is too long for a tag: at most ${MAX_TAG_LENGTH} characters.`
  if (tags.length > MAX_TAGS) return `At most ${MAX_TAGS} tags on a chore.`
  return null
}

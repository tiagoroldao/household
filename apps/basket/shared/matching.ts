/**
 * Fuzzy text matching for receipt lines, product and store names. Receipts
 * abbreviate a lot ("LATTE PS GRANAROLO 1L"), so matching is on word
 * tokens with prefix matching rather than on whole strings. Pure functions:
 * unit tested in tests/unit/matching.spec.ts.
 */

/** Lowercase, strip accents and punctuation, collapse spaces */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Word tokens of two characters or more */
export function tokens(text: string): string[] {
  return normalize(text)
    .split(' ')
    .filter((t) => t.length > 1)
}

/**
 * Similarity in [0, 1]: the share of tokens of the longer text that match a
 * token of the other, exactly or as a prefix of three characters or more.
 */
export function similarity(a: string, b: string): number {
  const ta = tokens(a)
  const tb = tokens(b)
  if (!ta.length || !tb.length) return 0
  let hits = 0
  for (const x of ta) {
    const hit = tb.some(
      (y) => y === x || (x.length >= 3 && y.startsWith(x)) || (y.length >= 3 && x.startsWith(y))
    )
    if (hit) hits++
  }
  return hits / Math.max(ta.length, tb.length)
}

/**
 * The key of a receipt name pattern: its text normalised, with `*` kept as
 * a word of its own, standing for any number of whole words (or none).
 * Null when it has no `*`, or no word of three characters to hold on to.
 */
export function patternKey(text: string): string | null {
  if (!text.includes('*')) return null
  const parts = text.split('*').map(normalize)
  if (!parts.some((part) => part.split(' ').some((word) => word.length >= 3))) return null
  return parts
    .join(' * ')
    .replace(/\* (?: ?\* ?)+/g, '* ')
    .trim()
}

/** Whether a receipt name's key is a pattern: normalised text never has a `*` */
export function isPatternKey(key: string): boolean {
  return key.includes('*')
}

/** Whether a line's normalised text fits a pattern's key */
export function matchesPattern(key: string, normalizedText: string): boolean {
  const words = normalizedText.split(' ').filter(Boolean)
  const parts = key.split('*').map((part) => part.split(' ').filter(Boolean))
  const startsAt = (part: string[], at: number) => part.every((word, i) => words[at + i] === word)
  const first = parts[0]
  const last = parts[parts.length - 1]
  const end = words.length - last.length
  if (first.length > end || !startsAt(first, 0) || !startsAt(last, end)) return false
  // Each middle part at its earliest place after the one before
  let at = first.length
  for (const part of parts.slice(1, -1)) {
    while (at + part.length <= end && !startsAt(part, at)) at++
    if (at + part.length > end) return false
    at += part.length
  }
  return true
}

export interface Matchable {
  name: string
  brand?: string | null
  aliases: string[]
}

/**
 * How well `query` matches a product: 1 for a known alias, otherwise the
 * best similarity with its name, brand + name, or an alias (aliases
 * weigh slightly less, as they are noisier).
 */
export function productScore(query: string, product: Matchable): number {
  const nq = normalize(query)
  if (product.aliases.some((a) => normalize(a) === nq)) return 1
  return Math.max(
    similarity(query, product.name),
    similarity(query, `${product.brand ?? ''} ${product.name}`),
    ...product.aliases.map((a) => similarity(query, a) * 0.95),
    0
  )
}

/** Whether `alias` is already among `aliases`, ignoring case and accents */
export function hasAlias(aliases: string[], alias: string): boolean {
  const n = normalize(alias)
  return aliases.some((a) => normalize(a) === n)
}

/** Score above which a match is safe to apply without asking */
export const AUTO_LINK_SCORE = 0.8
/** Score below which a candidate is not worth showing */
export const CANDIDATE_SCORE = 0.3

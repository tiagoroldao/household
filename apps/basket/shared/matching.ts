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

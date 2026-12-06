/**
 * (De)serialisation of a JSON array column (SQLite stores it as text).
 * Use with `@column(jsonArray)`.
 */
export const jsonArray = {
  prepare: (value: string[] | null | undefined) => JSON.stringify(value ?? []),
  consume: (value: string | string[] | null): string[] => {
    if (Array.isArray(value)) return value
    try {
      const parsed = JSON.parse(value ?? '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  },
}

/** A JSON object column (SQLite stores it as text). Use with `@column(jsonObject)`. */
export const jsonObject = {
  prepare: (value: Record<string, unknown> | null | undefined) => JSON.stringify(value ?? {}),
  consume: (value: string | Record<string, unknown> | null): Record<string, string | number> => {
    if (value && typeof value === 'object') return value as Record<string, string | number>
    try {
      const parsed = JSON.parse(value ?? '{}')
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
      return {}
    }
  },
}

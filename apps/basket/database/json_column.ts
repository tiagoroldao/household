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

/** (De)serialisation of any JSON value stored as text. Use with `@column(json)`. */
export const json = {
  prepare: (value: unknown) => JSON.stringify(value ?? null),
  consume: (value: unknown) => (typeof value === 'string' ? JSON.parse(value) : value),
}

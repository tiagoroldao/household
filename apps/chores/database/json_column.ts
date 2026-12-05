/**
 * (De)serialisation of a JSON column (SQLite stores it as text). Use with
 * `@column(jsonColumn<T>(fallback))`.
 */
export function jsonColumn<T>(fallback: T) {
  return {
    prepare: (value: T | null | undefined) => JSON.stringify(value ?? fallback),
    consume: (value: string | T | null): T => {
      if (value !== null && typeof value === 'object') return value as T
      try {
        return (JSON.parse((value as string | null) ?? 'null') as T) ?? fallback
      } catch {
        return fallback
      }
    },
  }
}

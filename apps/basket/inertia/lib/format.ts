/** Display formatting, in the browser's locale */

export function money(value: number | null | undefined, currency = 'EUR') {
  if (value === null || value === undefined) return '–'
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value)
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '–'
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '–'
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** A unit price with its basis: "€1.89/kg" */
export function perUnit(value: number | null | undefined, per: string) {
  return `${money(value)}/${per}`
}

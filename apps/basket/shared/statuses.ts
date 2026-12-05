/**
 * Fixed lists of values, shared by the server, the MCP tools and the pages
 * (one source of truth: never copy these into a page).
 */

/**
 * A Trip's status follows its receipts: `open` with none, `to_parse` while
 * one waits for the LLM, `parsed` once its lines are saved, and `reviewed`
 * once a member confirmed them (the only one set by hand).
 */
export const TRIP_STATUSES = ['open', 'to_parse', 'parsed', 'reviewed'] as const
export type TripStatus = (typeof TRIP_STATUSES)[number]

export const TRIP_STATUS_LABELS: Record<TripStatus, string> = {
  open: 'Open',
  to_parse: 'To parse',
  parsed: 'Parsed',
  reviewed: 'Reviewed',
}

export const RECEIPT_STATUSES = ['to_parse', 'parsed', 'error'] as const
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number]

export const RECEIPT_STATUS_LABELS: Record<ReceiptStatus, string> = {
  to_parse: 'To parse',
  parsed: 'Parsed',
  error: 'Unreadable',
}

/** How a receipt line is counted: pieces, or a weight / volume sold loose */
export const PURCHASE_UNITS = ['pcs', 'kg', 'l'] as const
export type PurchaseUnit = (typeof PURCHASE_UNITS)[number]

/** A product's package size unit */
export const SIZE_UNITS = ['g', 'kg', 'ml', 'cl', 'l', 'pcs'] as const
export type SizeUnit = (typeof SIZE_UNITS)[number]

/** Suggested product categories (free text is allowed) */
export const CATEGORIES = [
  'Produce',
  'Dairy',
  'Meat',
  'Fish',
  'Bakery',
  'Pantry',
  'Frozen',
  'Drinks',
  'Household',
  'Personal care',
] as const

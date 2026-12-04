import type { PurchaseUnit } from './statuses.js'

/**
 * Normalised prices: what was paid per kg, per litre or per piece, so
 * packages of different sizes compare. Pure: unit tested in
 * tests/unit/unit_prices.spec.ts.
 */

export type PriceBasis = 'kg' | 'l' | 'pcs'

export const PRICE_BASES = ['kg', 'l', 'pcs'] as const satisfies readonly PriceBasis[]

/**
 * How far back a kind's "cheapest" price at a store looks: a product not
 * bought for longer drops out (docs/adr/0006-kinds.md).
 */
export const CHEAPEST_WINDOW_DAYS = 183

/** Factor to the base unit, and the base unit, for each package size unit */
const TO_BASE: Record<string, [number, PriceBasis]> = {
  g: [0.001, 'kg'],
  kg: [1, 'kg'],
  ml: [0.001, 'l'],
  cl: [0.01, 'l'],
  l: [1, 'l'],
  pcs: [1, 'pcs'],
}

export interface PricedLine {
  unit: PurchaseUnit | string
  quantity: number
  lineTotal: number
}

export interface PackageSize {
  sizeValue: number | null
  sizeUnit: string | null
}

export interface NormalizedPrice {
  value: number
  per: PriceBasis
}

/**
 * The effective price (after discounts) per kg / l when sold loose, per
 * kg / l from the package size when known, otherwise per piece.
 */
export function normalizedPrice(line: PricedLine, size?: PackageSize | null): NormalizedPrice {
  const unitPrice = line.quantity ? line.lineTotal / line.quantity : line.lineTotal
  if (line.unit === 'kg' || line.unit === 'l') {
    return { value: round(unitPrice, 4), per: line.unit }
  }
  if (size?.sizeValue && size.sizeUnit && TO_BASE[size.sizeUnit]) {
    const [factor, base] = TO_BASE[size.sizeUnit]
    return { value: round(unitPrice / (size.sizeValue * factor), 4), per: base }
  }
  return { value: round(unitPrice, 4), per: 'pcs' }
}

/** Percentage change from `from` to `to`, one decimal */
export function pctChange(to: number, from: number): number {
  return round(((to - from) / from) * 100, 1)
}

export function round(value: number, decimals = 2): number {
  const f = 10 ** decimals
  return Math.round(value * f) / f
}

/** "500g", "1l", or null when the size is unknown */
export function formatSize(size: PackageSize): string | null {
  return size.sizeValue ? `${size.sizeValue}${size.sizeUnit ?? ''}` : null
}

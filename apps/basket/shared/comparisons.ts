import { normalize } from './matching.js'

/**
 * What a product's price is compared with at other stores
 * (docs/adr/0007-own-brands.md). Pure: unit tested in
 * tests/unit/comparisons.spec.ts.
 *
 * - `own_brand`: a chain's own brand (Selex at Emisfero) compares with the
 *   own brands of the same kind at other chains (Consiglia at Cadoro), and
 *   with itself at other chains that carry it.
 * - `brand`: when the kind's brand matters (milk: Lattebusche), the same
 *   brand of the kind elsewhere, any package size.
 * - `kind`: when any brand will do, every product of the kind.
 * - `product`: the product itself, when it has no kind (or the price is
 *   not on the kind's basis), or a brand that matters isn't known.
 */
export type Comparison = 'own_brand' | 'brand' | 'kind' | 'product'

/** Each chain's own brands, normalised: chain id -> brands */
export type OwnBrands = Map<number, Set<string>>

export function ownBrandsOf(chains: { id: number; ownBrands: string[] }[]): OwnBrands {
  return new Map(chains.map((c) => [c.id, new Set(c.ownBrands.map(normalize).filter(Boolean))]))
}

/** A brand some chain calls its own */
export function isOwnBrand(brand: string | null, ownBrands: OwnBrands): boolean {
  if (!brand) return false
  const key = normalize(brand)
  return [...ownBrands.values()].some((brands) => brands.has(key))
}

/** A brand that is the own brand of this chain */
export function isOwnBrandAt(
  brand: string | null,
  chainId: number | null,
  ownBrands: OwnBrands
): boolean {
  if (!brand || chainId === null) return false
  return ownBrands.get(chainId)?.has(normalize(brand)) ?? false
}

export function sameBrand(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && normalize(a) === normalize(b)
}

export function comparisonFor(
  product: {
    brand: string | null
    kind: { basis: string; brandMatters: boolean | number | null } | null
  },
  /** What this price is per (kg, l, pcs) */
  per: string,
  ownBrands: OwnBrands
): Comparison {
  const { kind, brand } = product
  if (!kind || kind.basis !== per) return 'product'
  if (isOwnBrand(brand, ownBrands)) return 'own_brand'
  // Truthy, not `=== true`: SQLite gives a model's boolean as 1
  if (kind.brandMatters) return brand ? 'brand' : 'product'
  return 'kind'
}

/**
 * Whether a purchase elsewhere is one to compare with, under `comparison`.
 * `other` is a purchase of the same kind (or of the same product, for
 * `product`), at a store of chain `chainId`.
 */
export function comparesWith(
  comparison: Comparison,
  product: { id: number; brand: string | null },
  other: { productId: number; brand: string | null; chainId: number | null },
  ownBrands: OwnBrands
): boolean {
  switch (comparison) {
    case 'product':
      return other.productId === product.id
    case 'kind':
      return true
    case 'brand':
      return sameBrand(other.brand, product.brand)
    case 'own_brand':
      return isOwnBrandAt(other.brand, other.chainId, ownBrands)
  }
}

import type { PriceBasis } from './unit_prices.js'
import type { PurchaseUnit, ReceiptStatus, SizeUnit, TripStatus } from './statuses.js'

/**
 * The shapes the services return: page props for the web app
 * (inertia/pages) and tool results for the MCP server (app/mcp). Plain
 * JSON values only; dates are ISO strings (`YYYY-MM-DD` for days). Type
 * aliases, not interfaces: Inertia props must be JSON-shaped, which TS checks
 * through an index signature only type aliases satisfy.
 */

// ---------- stores ----------

export type StoreView = {
  id: number
  name: string
  chainId: number | null
  /** The chain's name */
  chain: string | null
  /** How the chain's receipts print things, for whoever reads them */
  chainNotes: string | null
  location: string | null
  aliases: string[]
}

export type ChainView = {
  id: number
  name: string
  notes: string | null
  stores: { id: number; name: string }[]
}

// ---------- products ----------

export type ProductView = {
  id: number
  name: string
  brand: string | null
  category: string | null
  sizeValue: number | null
  sizeUnit: SizeUnit | null
  aliases: string[]
  notes: string | null
}

export type ProductRow = ProductView & {
  purchaseCount: number
  lastBought: string | null
  /** Set when the list was searched: how well the product matched */
  score?: number
}

/**
 * What a text printed on receipts means at a chain (or at a store with no
 * chain), with what the receipt doesn't say in `note`.
 */
export type ReceiptNameView = {
  id: number
  /** The chain, or the store's name when it has no chain */
  where: string
  text: string
  productId: number
  productName: string
  note: string | null
}

/** A receipt name that already means another product: left unchanged */
export type ReceiptNameConflict = {
  text: string
  where: string
  current: { productId: number; productName: string; note: string | null }
  proposed: { productId: number; productName: string }
}

export type ReceiptNameResult =
  | { status: 'created' | 'unchanged' | 'updated' | 'overridden'; receiptName: ReceiptNameView }
  | { status: 'conflict'; conflict: ReceiptNameConflict }

export type ReceiptLineMatch = {
  line: string
  /** What this text means at the store's chain: the answer, note included */
  receiptName: ReceiptNameView | null
  /** The same text at other chains: hints only */
  elsewhere: ReceiptNameView[]
  candidates: {
    id: number
    name: string
    brand: string | null
    size: string | null
    score: number
  }[]
}

// ---------- shopping lists ----------

export type ShoppingListSummary = {
  id: number
  name: string
  archived: boolean
  itemCount: number
  openCount: number
}

export type ListItemView = {
  id: number
  shoppingListId: number
  productId: number | null
  productName: string | null
  productBrand: string | null
  text: string
  quantity: number | null
  note: string | null
  checked: boolean
}

export type ShoppingListView = {
  id: number
  name: string
  archived: boolean
  items: ListItemView[]
}

// ---------- trips and receipts ----------

export type TripSummary = {
  id: number
  title: string | null
  date: string
  status: TripStatus
  storeId: number | null
  storeName: string | null
  shoppingListId: number | null
  totalAmount: number | null
  currency: string
  receiptCount: number
  pendingReceipts: number
  itemCount: number
}

export type ReceiptView = {
  id: number
  tripId: number
  status: ReceiptStatus
  parseNotes: string | null
  uploadedAt: string
}

export type PurchaseView = {
  id: number
  tripId: number
  receiptId: number | null
  productId: number | null
  productName: string | null
  productBrand: string | null
  rawText: string | null
  quantity: number
  unit: PurchaseUnit
  unitPrice: number | null
  lineTotal: number
  discount: number
}

export type TripView = TripSummary & {
  notes: string | null
  receipts: ReceiptView[]
  purchases: PurchaseView[]
  /** Sum of the lines' totals */
  itemsTotal: number
}

export type PendingReceipt = {
  receiptId: number
  tripId: number
  uploadedAt: string
  date: string
  title: string | null
  storeId: number | null
  storeName: string | null
  notes: string | null
}

// ---------- prices ----------

export type PriceObservation = {
  purchaseId: number
  tripId: number
  date: string
  storeId: number | null
  storeName: string | null
  quantity: number
  unit: PurchaseUnit
  unitPrice: number | null
  lineTotal: number
  discount: number
  rawText: string | null
  normalizedPrice: number
  per: PriceBasis
  onPromo: boolean
}

export type StorePrice = {
  storeId: number | null
  storeName: string
  lastPrice: number | null
  lastNormalized: number
  per: PriceBasis
  lastDate: string
  lastOnPromo: boolean
  min: number
  max: number
  observations: number
}

export type ProductPrices = {
  product: ProductView
  cheapestStore: StorePrice | null
  stores: StorePrice[]
  history: PriceObservation[]
}

export type TripReportLine = {
  purchaseId: number
  productId: number
  product: string
  paid: number
  unitPrice: number | null
  normalizedPrice: number
  per: PriceBasis
  onPromo: boolean
  previousSameStore: { date: string; unitPrice: number | null; changePct: number } | null
  bestElsewhere: { store: string; date: string; normalizedPrice: number; diffPct: number } | null
}

export type TripPriceReport = {
  trip: { id: number; date: string; store: string | null; total: number }
  lines: TripReportLine[]
  priceRises: TripReportLine[]
  cheaperElsewhere: TripReportLine[]
  potentialSaving: number
  unmatchedLines: (string | null)[]
}

export type PriceChange = {
  productId: number
  product: string
  store: string | null
  from: number
  to: number
  per: PriceBasis
  fromDate: string
  toDate: string
  changePct: number
  promoInvolved: boolean
}

export type StoreEstimate = {
  storeId: number
  store: string
  total: number
  covered: number
  coverage: string
  items: { product: string; price: number | null; date: string; cheapest: boolean }[]
}

export type StoreComparison = {
  stores: StoreEstimate[]
  productsWithoutPrices: { productId: number; product: string }[]
  splitPlan: { total: number; byStore: Record<string, { product: string; price: number | null }[]> }
  note: string
}

export type ListStoreComparison = StoreComparison & {
  list: { id: number; name: string }
  itemsNotLinkedToProducts: string[]
}

export type SpendingSummary = {
  from: string | null
  to: string | null
  byStore: { store: string; trips: number; spent: number }[]
  byCategory: { category: string; spent: number }[]
  byMonth: { month: string; spent: number }[]
}

// ---------- household ----------

export type MemberView = {
  id: number
  fullName: string | null
  email: string
}

export type AccessTokenView = {
  id: number
  name: string | null
  createdAt: string | null
  lastUsedAt: string | null
}

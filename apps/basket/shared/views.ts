import type { PriceBasis } from './unit_prices.js'
import type { Comparison } from './comparisons.js'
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
  /** The chain's own brands (Selex) */
  chainOwnBrands: string[]
  location: string | null
  aliases: string[]
}

export type ChainView = {
  id: number
  name: string
  notes: string | null
  /** Brands of its own (Selex at Emisfero): compared with other chains' own brands */
  ownBrands: string[]
  stores: { id: number; name: string }[]
}

// ---------- products ----------

export type ProductView = {
  id: number
  /** Its household link (hh://basket/…) */
  uri: string
  name: string
  brand: string | null
  category: string | null
  sizeValue: number | null
  sizeUnit: SizeUnit | null
  kindId: number | null
  kindName: string | null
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
  /** `*` in the text stands for any words */
  pattern: boolean
  productId: number
  productName: string
  note: string | null
  /** The other products the same text can mean there: it is ambiguous */
  alsoMeans: { productId: number; productName: string }[]
}

/** One of the products an ambiguous text can mean, with what helps to choose */
export type ReceiptNameMeaning = {
  productId: number
  productName: string
  note: string | null
  /** The latest paid at this chain, per piece or per kg / l before discount */
  lastPrice: { unitPrice: number; unit: PurchaseUnit; date: string } | null
}

/** A text that already means something else: left unchanged */
export type ReceiptNameConflict = {
  text: string
  where: string
  /** The receipt name that covers the text: the same text, or a pattern */
  knownAs: { text: string; pattern: boolean }
  current: { productId: number; productName: string; note: string | null }[]
  proposed: { productId: number; productName: string }
}

export type ReceiptNameResult =
  | {
      status: 'created' | 'unchanged' | 'updated' | 'overridden'
      receiptName: ReceiptNameView
      /** Exact texts a new pattern covers, now removed */
      replaced?: string[]
    }
  | { status: 'conflict'; conflict: ReceiptNameConflict }

// ---------- kinds ----------

/** What the household shops for ("Basmati rice"), compared per `basis` */
export type KindView = {
  id: number
  /** Its household link (hh://basket/…) */
  uri: string
  name: string
  basis: PriceBasis
  /**
   * The brand is part of what it is (a soda: true) or not (Grana Padano:
   * false); null until the household has said
   */
  brandMatters: boolean | null
  notes: string | null
  productCount: number
  /** Set when the list was searched: how well the kind matched */
  score?: number
}

/** A purchase of a kind's product, as compared at kind level */
/** A kind merged into another, which can be undone */
export type KindMergeView = {
  id: number
  intoKindId: number
  /** The merged kind as it was */
  name: string
  basis: PriceBasis
  brandMatters: boolean | null
  notes: string | null
  productCount: number
  listItemCount: number
  mergedAt: string
}

export type KindPrice = {
  productId: number
  product: string
  brand: string | null
  normalizedPrice: number
  /** What was paid per piece / package, before discount */
  unitPrice: number | null
  date: string
  onPromo: boolean
  /** Its brand is this store's chain's own brand */
  ownBrand: boolean
}

export type KindStorePrice = {
  storeId: number
  storeName: string
  /** The latest purchase of the kind at this store */
  usual: KindPrice
  /** The lowest price of the kind at this store in the window; null when none */
  cheapest: KindPrice | null
  /** The lowest price of the chain's own brands of the kind in the window; null when none */
  ownBrand: KindPrice | null
}

export type KindPrices = {
  kind: KindView
  windowDays: number
  /** Lowest `cheapest` first; stores with no recent purchase last */
  stores: KindStorePrice[]
  cheapestStore: KindStorePrice | null
  products: (Pick<ProductView, 'id' | 'name' | 'brand' | 'sizeValue' | 'sizeUnit'> & {
    /** Its purchases are on the kind's basis (size or weight known) */
    comparable: boolean
  })[]
}

export type ReceiptLineMatch = {
  line: string
  /** What this text means at the store's chain: the answer, note included */
  receiptName: ReceiptNameView | null
  /** The products it can mean there when there are several: one must be chosen */
  ambiguous: ReceiptNameMeaning[]
  /** The same text at other chains: hints only */
  elsewhere: ReceiptNameView[]
  candidates: {
    id: number
    name: string
    brand: string | null
    size: string | null
    kindName: string | null
    /** Whether the brand matters for its kind; null when not decided */
    kindBrandMatters: boolean | null
    score: number
  }[]
}

// ---------- shopping lists ----------

export type ShoppingListSummary = {
  id: number
  /** Its household link (hh://basket/…) */
  uri: string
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
  /** Any product of this kind will do (when no product is named) */
  kindId: number | null
  kindName: string | null
  text: string
  quantity: number | null
  note: string | null
  checked: boolean
}

export type ShoppingListView = {
  id: number
  /** Its household link (hh://basket/…) */
  uri: string
  name: string
  archived: boolean
  items: ListItemView[]
}

// ---------- trips and receipts ----------

export type TripSummary = {
  id: number
  /** Its household link (hh://basket/…) */
  uri: string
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
  productId: number
  product: string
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
  /** The cheapest of the line's kind (or product) at another store, recently */
  bestElsewhere: {
    /** What it was compared with (shared/comparisons.ts) */
    compared: Comparison
    store: string
    date: string
    product: string
    brand: string | null
    sameProduct: boolean
    normalizedPrice: number
    diffPct: number
  } | null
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
  items: {
    /** The list's product or kind */
    item: string
    /** What would be bought there: the product, or the kind's usual one */
    product: string
    price: number | null
    date: string
    cheapest: boolean
  }[]
}

export type StoreComparison = {
  stores: StoreEstimate[]
  /** Products and kinds with no known price anywhere */
  withoutPrices: string[]
  splitPlan: { total: number; byStore: Record<string, { product: string; price: number | null }[]> }
  note: string
}

export type ListStoreComparison = StoreComparison & {
  list: { id: number; name: string }
  /** Items linked to neither a product nor a kind */
  itemsNotLinked: string[]
}

export type SpendingSummary = {
  from: string | null
  to: string | null
  byStore: { store: string; trips: number; spent: number }[]
  byCategory: { category: string; spent: number }[]
  byMonth: { month: string; spent: number }[]
}

// ---------- household ----------

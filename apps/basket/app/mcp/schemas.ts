import { z } from 'zod'
import { PURCHASE_UNITS, SIZE_UNITS, TRIP_STATUSES } from '#shared/statuses'

/** Zod shapes reused by several tools */

export const id = () => z.number().int().positive()

export const date = () => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD')

export const tripStatus = z.enum(TRIP_STATUSES)

export const productInput = z.object({
  name: z
    .string()
    .min(1)
    .describe("Generic, readable product name, e.g. 'Whole milk', 'Spaghetti n.5'"),
  brand: z.string().nullish(),
  category: z
    .string()
    .nullish()
    .describe(
      'e.g. Produce, Dairy, Meat, Fish, Bakery, Pantry, Frozen, Drinks, Household, Personal care'
    ),
  sizeValue: z.number().positive().nullish().describe('Package size number, e.g. 500'),
  sizeUnit: z.enum(SIZE_UNITS).nullish(),
  kindId: id()
    .nullish()
    .describe('What it is for price comparisons (list_kinds; create_kind if none fits)'),
  notes: z.string().nullish(),
})

export const purchaseInput = z.object({
  rawText: z.string().describe('Line text exactly as printed on the receipt'),
  productId: id()
    .nullish()
    .describe(
      'Existing product id, if matched. Leave it and newProduct out while an ambiguous line is undecided'
    ),
  newProduct: productInput
    .nullish()
    .describe('Create a new product for this line (when no productId)'),
  quantity: z
    .number()
    .positive()
    .default(1)
    .describe('Number of pieces, or weight in kg / volume in l when unit is kg/l'),
  unit: z.enum(PURCHASE_UNITS).default('pcs'),
  unitPrice: z.number().nullish().describe('Price per piece or per kg/l before discount'),
  lineTotal: z.number().describe('Amount actually paid for this line, after discounts'),
  discount: z
    .number()
    .min(0)
    .default(0)
    .describe('Discount applied to this line, as a positive number'),
  overrideReceiptName: z
    .boolean()
    .optional()
    .describe(
      'Only after the user confirmed it: this product replaces everything the text meant at the chain. If it can mean both, use set_receipt_name with alsoMeans instead'
    ),
})

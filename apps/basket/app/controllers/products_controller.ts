import type { HttpContext } from '@adonisjs/core/http'
import { productSearchValidator, productValidator } from '#validators/catalogue'
import { listProducts, mergeProducts, updateProduct } from '#services/catalogue'
import { productPrices } from '#services/prices'
import { listReceiptNames } from '#services/receipt_names'
import { listKinds } from '#services/kinds'

export default class ProductsController {
  async index({ inertia, request }: HttpContext) {
    const { q } = await request.validateUsing(productSearchValidator, { data: request.qs() })
    return inertia.render('products/index', { products: await listProducts(q), query: q ?? '' })
  }

  /** JSON for pickers (adding a list item, merging a duplicate) */
  async search({ request }: HttpContext) {
    const { q } = await request.validateUsing(productSearchValidator, { data: request.qs() })
    if (!q) return []
    const products = await listProducts(q)
    return products.slice(0, 8)
  }

  async show({ inertia, params }: HttpContext) {
    return inertia.render('products/show', {
      prices: await productPrices(params.id),
      receiptNames: await listReceiptNames({ productId: Number(params.id) }),
      kinds: await listKinds(),
    })
  }

  async update({ request, params, response }: HttpContext) {
    await updateProduct(params.id, await request.validateUsing(productValidator))
    response.redirect().back()
  }

  /** Merge the duplicate `fromId` into this product */
  async merge({ params, response, session }: HttpContext) {
    await mergeProducts(Number(params.id), Number(params.fromId))
    session.flash('success', 'Products merged')
    response.redirect().toRoute('products.show', { id: params.id })
  }
}

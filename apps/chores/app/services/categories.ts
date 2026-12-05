import db from '@adonisjs/lucid/services/db'
import { Exception } from '@adonisjs/core/exceptions'
import Category from '#models/category'
import RuleError from '#exceptions/rule_error'
import type { CategoryView } from '#shared/views'

/**
 * Categories (GLOSSARY.md: Category): a managed list, one per chore at
 * most. Names are unique whatever their case; deleting a category leaves
 * its chores uncategorised.
 */

export const MAX_CATEGORY_NAME = 60

export async function findCategory(id: number) {
  const category = await Category.find(id)
  if (!category) {
    throw new Exception(`No category with id ${id}`, { status: 404, code: 'E_NOT_FOUND' })
  }
  return category
}

/** Every category by name, with how many chores (archived included) are in it */
export async function listCategories(): Promise<CategoryView[]> {
  const categories = await Category.query().orderByRaw('name collate nocase')
  const counts = await db
    .from('chores')
    .whereNotNull('category_id')
    .groupBy('category_id')
    .select('category_id')
    .count('* as total')
  const byId = new Map(counts.map((r) => [Number(r.category_id), Number(r.total)]))
  return categories.map((c) => ({ id: c.id, name: c.name, choreCount: byId.get(c.id) ?? 0 }))
}

/** Trimmed, inner spaces collapsed; refused when empty, too long, or taken (whatever the case) */
async function cleanName(name: string, except?: number) {
  const clean = name.trim().replace(/\s+/g, ' ')
  if (!clean) throw new RuleError('Give the category a name.')
  if (clean.length > MAX_CATEGORY_NAME) {
    throw new RuleError(`A category name has at most ${MAX_CATEGORY_NAME} characters.`)
  }
  const query = Category.query().whereRaw('name = ? collate nocase', [clean])
  if (except) query.whereNot('id', except)
  const taken = await query.first()
  if (taken) throw new RuleError(`There is already a category "${taken.name}".`)
  return clean
}

export async function createCategory(name: string): Promise<CategoryView> {
  const category = await Category.create({ name: await cleanName(name) })
  return { id: category.id, name: category.name, choreCount: 0 }
}

export async function renameCategory(id: number, name: string): Promise<CategoryView> {
  const category = await findCategory(id)
  category.name = await cleanName(name, id)
  await category.save()
  const [{ total }] = await db.from('chores').where('category_id', id).count('* as total')
  return { id: category.id, name: category.name, choreCount: Number(total) }
}

/** Deletes the category; its chores stay, uncategorised. Says how many. */
export async function deleteCategory(id: number) {
  const category = await findCategory(id)
  return db.transaction(async (trx) => {
    // The foreign key does this too; doing it here counts them and doesn't rely on the pragma
    const [{ total }] = await trx.from('chores').where('category_id', id).count('* as total')
    await trx.from('chores').where('category_id', id).update({ category_id: null })
    category.useTransaction(trx)
    await category.delete()
    return { deleted: { id, name: category.name }, uncategorised: Number(total) }
  })
}

/**
 * A category named by the user or the LLM, to its id: undefined when not
 * given, null for none (null or ""), otherwise the category of that name
 * whatever its case. An unknown name is refused with the existing ones:
 * categories are created on purpose, not by a typo.
 */
export async function categoryIdByName(name: string | null | undefined) {
  if (name === undefined) return undefined
  const clean = name?.trim().replace(/\s+/g, ' ')
  if (!clean) return null
  const category = await Category.query().whereRaw('name = ? collate nocase', [clean]).first()
  if (category) return category.id
  const existing = await listCategories()
  const names = existing.map((c) => `"${c.name}"`)
  throw new RuleError(
    `No category "${clean}". ${
      names.length ? `The categories are ${names.join(', ')}.` : 'There are no categories yet.'
    } Use one of them, or ask the user before creating it (create_category).`
  )
}

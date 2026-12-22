'use strict'

/**
 * O que o público (website, apps) não vê por causa das categorias — mesma regra da API Nest:
 * - categorias desativadas pelo admin e as subcategorias delas;
 * - produtos cujas categorias estão todas desativadas com "esconder produtos";
 * - produtos sem categoria, quando a setting "Mostrar produtos sem categoria" está desligada.
 * Fica em memória 1 minuto.
 */
const Database = use('Database')

const SHOW_UNCATEGORIZED_SETTING = 'Mostrar produtos sem categoria'
const TTL_MS = 60 * 1000
let snap = null
let loading = null

async function load () {
  const off = (await Database.raw(
    `WITH RECURSIVE off(id, hide) AS (
       SELECT id, hide_products FROM categories WHERE active = false
       UNION
       SELECT c.id, off.hide FROM categories c JOIN off ON c."parentCategoryId" = off.id
     )
     SELECT id, bool_or(hide) AS hide FROM off GROUP BY id`
  )).rows
  const hideIds = off.filter((o) => o.hide).map((o) => Number(o.id))
  const hidden = hideIds.length
    ? (await Database.raw(
        `SELECT cp."productsId" AS id
           FROM categories_products_products cp
           LEFT JOIN (SELECT unnest(?::int[]) AS id) h ON h.id = cp."categoriesId"
          GROUP BY cp."productsId"
         HAVING bool_and(h.id IS NOT NULL)`,
        [`{${hideIds.join(',')}}`]
      )).rows
    : []
  const setting = await Database.table('settings').where('name', SHOW_UNCATEGORIZED_SETTING).select('value').first()
  const showUncategorized = ((setting && setting.value) || 'true') !== 'false'
  const uncategorized = showUncategorized
    ? []
    : (await Database.raw(
        `SELECT p.id FROM products p
          WHERE NOT EXISTS (SELECT 1 FROM categories_products_products c WHERE c."productsId" = p.id)`
      )).rows
  return {
    at: Date.now(),
    inactiveCategoryIds: off.map((o) => Number(o.id)),
    hiddenProductIds: [...new Set([...hidden, ...uncategorized].map((r) => Number(r.id)))]
  }
}

async function get () {
  if (snap && Date.now() - snap.at < TTL_MS) return snap
  if (!loading) {
    loading = load().then((s) => { snap = s; return s }).finally(() => { loading = null })
  }
  return loading
}

module.exports = {
  async inactiveCategoryIds () { return (await get()).inactiveCategoryIds },
  async hiddenProductIds () { return (await get()).hiddenProductIds },
  async isCategoryInactive (id) { return (await get()).inactiveCategoryIds.includes(Number(id)) },
  async isProductHidden (id) { return (await get()).hiddenProductIds.includes(Number(id)) },
  invalidate () { snap = null }
}

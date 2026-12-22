'use strict'

/**
 * Quem não é da equipa (clientes, visitantes, website e apps) não vê o preço de compra nem a comissão
 * dos produtos. Antes a API pública devolvia o custo e dava para calcular a margem.
 * A app do lojista e o admin (perfis admin/manager/sales, com sessão) continuam a receber tudo.
 */
const STAFF = new Set(['admin', 'manager', 'sales'])
const HIDDEN = ['purchasePrice', 'comission']

function strip (value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return value
  if (value instanceof Date || Buffer.isBuffer(value)) return value
  seen.add(value)
  if (Array.isArray(value)) { value.forEach((v) => strip(v, seen)); return value }
  for (const k of HIDDEN) if (k in value) delete value[k]
  for (const k of Object.keys(value)) strip(value[k], seen)
  return value
}

class HideCostFields {
  async handle ({ auth, response }, next) {
    await next()
    try {
      let user = auth && auth.user
      if (!user && auth) {
        try { user = await auth.getUser() } catch (e) { user = null }
      }
      if (user && STAFF.has(String(user.role))) return
      // Adonis 4: response.lazyBody = { method, args: [body, ...] }
      const lazy = response.lazyBody
      const body = lazy && Array.isArray(lazy.args) ? lazy.args[0] : null
      if (!body || typeof body !== 'object' || Buffer.isBuffer(body) || typeof body.pipe === 'function') return
      lazy.args[0] = strip(JSON.parse(JSON.stringify(body)))
    } catch (e) {
      // nunca partir a resposta por causa disto
    }
  }
}

module.exports = HideCostFields

'use strict'

/**
 * Quem não é da equipa (clientes, visitantes, website e apps) não vê o preço de compra nem a comissão
 * dos produtos. Antes a API pública devolvia o custo e dava para calcular a margem.
 * Este middleware só marca o pedido; as respostas (macros ok/created… em start/hooks.js) é que tiram os campos.
 * A app do lojista e o admin (perfis admin/manager/sales, com sessão) continuam a receber tudo.
 */
const STAFF = new Set(['admin', 'manager', 'sales'])

class HideCostFields {
  async handle ({ auth, response }, next) {
    let user = null
    try {
      user = (auth && auth.user) || (auth ? await auth.getUser() : null)
    } catch (e) {
      user = null
    }
    response._hideCost = !(user && STAFF.has(String(user.role)))
    await next()
  }
}

module.exports = HideCostFields

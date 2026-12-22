'use strict'
/** @typedef {import('@adonisjs/framework/src/Request')} Request */
/** @typedef {import('@adonisjs/framework/src/Response')} Response */
/** @typedef {import('@adonisjs/framework/src/View')} View */

const Permissions = use('App/Helpers/Permissions')

class Role {
  /**
   * Perfil fixo (role:...) e, por cima, as permissões editáveis no admin (App/Helpers/Permissions).
   * Em modo sombra decide como sempre e só regista diferenças; em modo enforce decidem as permissões.
   */
  async handle ({ auth, request, response }, next, allowedRoles) {
    // Garantir que está autenticado
    if (!auth.user) {
      return response.unauthorized()
    }

    const old = allowedRoles.includes(auth.user.role)
    let allowed = old
    if (!Permissions.isSuperAdmin(auth.user)) {
      try {
        await Permissions.ensureCatalog()
        const key = Permissions.keyFor(request.method(), request.url())
        if (key) {
          // funcionalidade não libertada pelo super admin: invisível, também em modo sombra
          if (await Permissions.isLocked(key)) return response.notFound()
          const neu = await Permissions.has(auth.user, key)
          if (Permissions.mode() === 'enforce') allowed = neu
          else if (neu !== old) Permissions.recordDivergence(String(auth.user.role), key, old, neu)
        }
      } catch (e) {
        // tabelas em falta ou BD lenta: fica a decisão antiga
      }
    }

    if (!allowed) {
      return response.forbidden('Sem permissão para acessar este recurso')
    }

    await next()
  }
}

module.exports = Role

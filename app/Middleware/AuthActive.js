'use strict'

const { isBlockedUser, sendBlockedSession } = use('App/Helpers/AccountStatus')

/**
 * O `auth` das rotas: o middleware de autenticação do Adonis e, depois dele,
 * recusa contas bloqueadas pelo admin (os tokens já emitidos deixam de valer).
 */
class AuthActive {
  constructor () {
    this.inner = use('Adonis/Middleware/Auth')
  }

  async handle (ctx, next, schemes) {
    let blocked = false
    await this.inner.handle(ctx, async () => {
      if (isBlockedUser(ctx.auth && ctx.auth.user)) {
        blocked = true
        return
      }
      await next()
    }, schemes)
    if (blocked) sendBlockedSession(ctx.response)
  }
}

module.exports = AuthActive

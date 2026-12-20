'use strict'

/**
 * Bloqueio de contas pelo admin (coluna users.is_blocked, migration 10 da API Nest).
 * Conta bloqueada: não entra (email, Google, Apple), não volta a registar-se com o mesmo email
 * e os tokens que já tem deixam de valer no pedido seguinte.
 */
const ACCOUNT_BLOCKED_CODE = 'account_blocked'
const ACCOUNT_BLOCKED_TITLE = 'Conta bloqueada'
const ACCOUNT_BLOCKED_MESSAGE = 'Conta bloqueada. Contacte o apoio ao cliente.'

function isBlockedUser (user) {
  if (!user) return false
  const u = typeof user.toJSON === 'function' ? user.toJSON() : user
  return u.is_blocked === true || u.is_blocked === 1 || u.is_blocked === 't'
}

/** 403 com o mesmo formato das macros (statusCode/message/data) e `error`, que a app já mostra no Google/Apple */
function sendBlocked (response) {
  return response.status(403).json({
    statusCode: 403,
    code: ACCOUNT_BLOCKED_CODE,
    title: ACCOUNT_BLOCKED_TITLE,
    message: ACCOUNT_BLOCKED_MESSAGE,
    error: ACCOUNT_BLOCKED_MESSAGE,
    data: null
  })
}

/**
 * Token de uma conta bloqueada: 401 com "token inválido" na mensagem, para as apps já publicadas
 * tratarem como sessão expirada e terminarem a sessão.
 */
function sendBlockedSession (response) {
  return response.status(401).json({
    statusCode: 401,
    code: ACCOUNT_BLOCKED_CODE,
    title: ACCOUNT_BLOCKED_TITLE,
    message: 'Conta bloqueada: token inválido. Contacte o apoio ao cliente.',
    error: ACCOUNT_BLOCKED_MESSAGE,
    data: null
  })
}

module.exports = { ACCOUNT_BLOCKED_CODE, ACCOUNT_BLOCKED_MESSAGE, isBlockedUser, sendBlocked, sendBlockedSession }

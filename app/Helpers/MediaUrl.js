'use strict'

/**
 * Endereço público das imagens, num único sítio (igual ao da API Nest: src/local-files/media-url.ts).
 *
 * As tabelas guardam o caminho no bucket; as APIs devolvem o endereço completo montado aqui.
 * Para mudar de armazenamento (ex.: Cloudflare), basta mudar MEDIA_PUBLIC_BASE_URL.
 */
const SUPABASE_PUBLIC = /\/storage\/v1\/object\/public\/[^/]+\//

function mediaBaseUrl (env = process.env) {
  const explicit = String(env.MEDIA_PUBLIC_BASE_URL || '').trim()
  if (explicit) return explicit.replace(/\/+$/, '')
  const supabase = String(env.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const bucket = String(env.SUPABASE_BUCKET || 'uploads').trim()
  return `${supabase}/storage/v1/object/public/${bucket}`
}

function decodeSafe (s) {
  try { return decodeURIComponent(s) } catch (e) { return s }
}

/** Caminho do bucket (ou endereço antigo do Supabase) → endereço público atual. Outros endereços ficam iguais */
function mediaUrl (path, env = process.env) {
  if (!path) return null
  let relative = String(path).trim()
  if (/^https?:\/\//i.test(relative)) {
    const m = SUPABASE_PUBLIC.exec(relative)
    if (!m) return relative
    relative = relative.slice(m.index + m[0].length)
  }
  relative = relative.replace(/^\/+/, '')
  return `${mediaBaseUrl(env)}/${relative.split('/').map((s) => encodeURIComponent(decodeSafe(s))).join('/')}`
}

module.exports = { mediaUrl, mediaBaseUrl }

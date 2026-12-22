'use strict'

/**
 * Perfis e permissões editáveis no admin — lado do Core (mesmas tabelas da API Nest).
 * Cada rota do Core com o middleware "role:..." é uma permissão "Core.<VERBO> <caminho>". No primeiro uso,
 * as permissões novas recebem os perfis que o código aceitava (exatamente como o middleware compara hoje).
 * PERMISSIONS_MODE=shadow (por omissão): decide como antes e regista diferenças; enforce: decide pelas permissões.
 */
const Database = use('Database')
const Route = use('Route')

const TTL_MS = 60 * 1000
const DEFAULT_SUPER_ADMIN_EMAILS = 'thecarrentals.26@gmail.com'
let catalog = null
let synced = null
let snap = null
let loading = null
const divergences = new Map()

const mode = () => (process.env.PERMISSIONS_MODE === 'enforce' ? 'enforce' : 'shadow')

function isSuperAdmin (user) {
  const emails = (process.env.SUPER_ADMIN_EMAILS || DEFAULT_SUPER_ADMIN_EMAILS).split(',').map((e) => e.trim().toLowerCase()).filter(Boolean)
  return !!user && user.role === 'admin' && emails.includes(String(user.email || '').trim().toLowerCase())
}

/** Rotas com role:... → [{ key, regex, verbs, label, roles }] */
function buildCatalog () {
  const out = []
  for (const r of Route.list()) {
    const json = r.toJSON ? r.toJSON() : r
    const mw = (json.middleware || []).find((m) => typeof m === 'string' && m.startsWith('role:'))
    if (!mw) continue
    // mesma comparação que o middleware faz hoje: "role:admin, manager" → ['admin', ' manager'] (o segundo nunca coincide)
    const roles = mw.slice(5).split(',').filter((x) => x === x.trim())
    const pattern = json.route
    const verbs = (json.verbs || []).filter((v) => v !== 'HEAD')
    for (const verb of verbs) {
      const regex = new RegExp('^' + pattern.replace(/\/:[^/]+/g, '/[^/]+').replace(/\//g, '\\/') + '\\/?$')
      out.push({ key: `Core.${verb} ${pattern}`, regex, verb, label: `${verb} ${pattern}`, roles })
    }
  }
  return out
}

async function ensureCatalog () {
  if (!catalog) catalog = buildCatalog()
  if (!synced) {
    synced = (async () => {
      const known = new Set((await Database.raw('SELECT key FROM permissions_catalog')).rows.map((r) => r.key))
      const profiles = (await Database.raw('SELECT id, key FROM profiles WHERE builtin')).rows
      const idByKey = new Map(profiles.map((p) => [p.key, Number(p.id)]))
      for (const c of catalog) {
        await Database.raw(
          `INSERT INTO permissions_catalog (key, area, label, default_roles, seen_at) VALUES (?, ?, ?, ?, now())
           ON CONFLICT (key) DO UPDATE SET label = EXCLUDED.label, default_roles = EXCLUDED.default_roles, seen_at = now()`,
          [c.key, 'Core (website, apps e app do lojista)', c.label, c.roles.join(',')]
        )
        if (known.has(c.key)) continue
        // funcionalidade nova (o catálogo já existia): nasce bloqueada até o super admin a libertar no ecrã
        // só depois da primeira vez do Core neste ambiente (as chaves da Nest não contam)
        // e só se o recurso for novo (ex.: /api/campanhas): uma rota antiga que passou a ter perfil (ex.: /api/users)
        // não é funcionalidade nova e não pode ficar bloqueada
        const res = (k) => (k.split(' ')[1] || '').split('/')[2] || ''
        const knownRes = new Set([...known].filter((k) => k.startsWith('Core.')).map(res))
        if ([...known].some((k) => k.startsWith('Core.')) && !knownRes.has(res(c.key))) {
          await Database.raw('UPDATE permissions_catalog SET super_admin_only = true WHERE key = ? AND super_admin_only IS NULL', [c.key])
        }
        for (const role of c.roles) {
          const pid = idByKey.get(role)
          if (pid) await Database.raw('INSERT INTO profile_permissions (profile_id, permission) VALUES (?, ?) ON CONFLICT DO NOTHING', [pid, c.key])
        }
      }
      snap = null
    })().catch((e) => {
      synced = null
      throw e
    })
  }
  return synced
}

async function load () {
  const lockedRows = (await Database.raw('SELECT key FROM permissions_catalog WHERE super_admin_only').catch(() => ({ rows: [] }))).rows
  const [perms, profiles, users, overrides] = await Promise.all([
    Database.raw('SELECT profile_id, permission FROM profile_permissions'),
    Database.raw('SELECT id, key FROM profiles'),
    Database.raw('SELECT id, profile_id FROM users WHERE profile_id IS NOT NULL'),
    Database.raw('SELECT user_id, permission, allowed FROM user_permission_overrides')
  ])
  const profilePerms = new Map()
  perms.rows.forEach((r) => {
    const id = Number(r.profile_id)
    if (!profilePerms.has(id)) profilePerms.set(id, new Set())
    profilePerms.get(id).add(r.permission)
  })
  const ov = new Map()
  overrides.rows.forEach((r) => {
    const id = Number(r.user_id)
    if (!ov.has(id)) ov.set(id, new Map())
    ov.get(id).set(r.permission, !!r.allowed)
  })
  return {
    at: Date.now(),
    profilePerms,
    profileByKey: new Map(profiles.rows.map((p) => [p.key, Number(p.id)])),
    userProfile: new Map(users.rows.map((u) => [Number(u.id), Number(u.profile_id)])),
    overrides: ov,
    locked: new Set(lockedRows.map((r) => r.key))
  }
}

async function get () {
  if (snap && Date.now() - snap.at < TTL_MS) return snap
  if (!loading) loading = load().then((s) => { snap = s; return s }).finally(() => { loading = null })
  return loading
}

async function has (user, key) {
  if (isSuperAdmin(user)) return true
  const s = await get()
  if (s.locked.has(key)) return false
  const o = s.overrides.get(Number(user.id))
  if (o && o.has(key)) return o.get(key)
  const pid = s.userProfile.get(Number(user.id)) || s.profileByKey.get(String(user.role))
  return !!pid && !!(s.profilePerms.get(pid) && s.profilePerms.get(pid).has(key))
}

/** Chave da permissão para este pedido (null se a rota não estiver no catálogo) */
function keyFor (method, url) {
  if (!catalog) catalog = buildCatalog()
  const path = String(url || '').split('?')[0]
  const c = catalog.find((x) => x.verb === method && x.regex.test(path))
  return c ? c.key : null
}

async function isLocked (key) {
  const s = await get()
  return s.locked.has(key)
}

function recordDivergence (role, key, old, neu) {
  const k = `${role}|${key}`
  const cur = divergences.get(k)
  divergences.set(k, { old, neu, count: ((cur && cur.count) || 0) + 1, lastAt: new Date().toISOString() })
  if (!cur) console.warn(`[Permissões] Modo sombra: ${role} em ${key} → antes ${old ? 'permitido' : 'negado'}, novo ${neu ? 'permitido' : 'negado'}`)
}

module.exports = { mode, isSuperAdmin, ensureCatalog, has, isLocked, keyFor, recordDivergence, divergences }

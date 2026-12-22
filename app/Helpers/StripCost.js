'use strict'

const HIDDEN = ['purchasePrice', 'comission']

/** Cópia da resposta sem os campos de custo dos produtos (recursivo) */
function stripCost (data) {
  if (!data || typeof data !== 'object') return data
  let copy
  try { copy = JSON.parse(JSON.stringify(data)) } catch (e) { return data }
  const walk = (v) => {
    if (!v || typeof v !== 'object') return
    if (Array.isArray(v)) return v.forEach(walk)
    for (const k of HIDDEN) if (k in v) delete v[k]
    Object.keys(v).forEach((k) => walk(v[k]))
  }
  walk(copy)
  return copy
}

module.exports = { stripCost }

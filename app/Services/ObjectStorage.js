'use strict'

/**
 * Cliente mínimo para armazenamento compatível com S3 (Backblaze B2, Cloudflare R2, AWS).
 * Igual ao da API Nest (src/local-files/object-storage.ts).
 *
 * Variáveis: S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
 */
const crypto = require('crypto')
const https = require('https')
const http = require('http')

function s3ConfigFromEnv (env = process.env) {
  const endpoint = String(env.S3_ENDPOINT || '').trim().replace(/\/+$/, '')
  const bucket = String(env.S3_BUCKET || '').trim()
  const accessKeyId = String(env.S3_ACCESS_KEY_ID || '').trim()
  const secretAccessKey = String(env.S3_SECRET_ACCESS_KEY || '').trim()
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null
  return {
    endpoint: /^https?:\/\//i.test(endpoint) ? endpoint : `https://${endpoint}`,
    region: String(env.S3_REGION || 'us-east-1').trim(),
    bucket,
    accessKeyId,
    secretAccessKey
  }
}

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex')
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest()

function rfc3986 (s) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}

/** Chave do objeto → caminho codificado uma única vez */
function encodeKey (key) {
  return String(key).replace(/^\/+/, '').split('/').map(rfc3986).join('/')
}

/** Headers assinados (SigV4). Exportado para testes. */
function signS3 (cfg, method, url, headersIn, payloadHash, now = new Date()) {
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const day = amzDate.slice(0, 8)
  const scope = `${day}/${cfg.region}/s3/aws4_request`

  const headers = {}
  for (const [k, v] of Object.entries(headersIn || {})) headers[k.toLowerCase()] = String(v).trim()
  headers.host = url.host
  headers['x-amz-content-sha256'] = payloadHash
  headers['x-amz-date'] = amzDate
  const names = Object.keys(headers).sort()

  const query = [...url.searchParams.entries()]
    .map(([k, v]) => [rfc3986(k), rfc3986(v)])
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')

  const canonical = [
    method,
    url.pathname,
    query,
    names.map((n) => `${n}:${headers[n]}`).join('\n') + '\n',
    names.join(';'),
    payloadHash
  ].join('\n')

  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n')
  let key = hmac('AWS4' + cfg.secretAccessKey, day)
  key = hmac(key, cfg.region)
  key = hmac(key, 's3')
  key = hmac(key, 'aws4_request')
  const signature = crypto.createHmac('sha256', key).update(toSign).digest('hex')

  const out = Object.assign({}, headers)
  delete out.host
  out.authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, ` +
    `SignedHeaders=${names.join(';')}, Signature=${signature}`
  return out
}

function request (method, url, headers, body) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'http:' ? http : https
    const req = lib.request(url, { method, headers, timeout: 20000 }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }))
    })
    req.on('timeout', () => req.destroy(new Error('S3 timeout')))
    req.on('error', reject)
    if (body) req.write(body)
    req.end()
  })
}

class ObjectStorage {
  constructor (cfg) {
    this.cfg = cfg
  }

  _url (key) {
    return new URL(`${this.cfg.endpoint}/${this.cfg.bucket}/${encodeKey(key)}`)
  }

  async _send (method, key, body, headers = {}) {
    const url = this._url(key)
    const signed = signS3(this.cfg, method, url, headers, sha256(body || ''))
    if (body) signed['content-length'] = String(body.length)
    return request(method, url, signed, body)
  }

  async put (key, body, contentType, cacheControl = 'public, max-age=31536000, immutable') {
    const res = await this._send('PUT', key, body, { 'content-type': contentType, 'cache-control': cacheControl })
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`S3 PUT ${key} → ${res.status} ${res.body.toString().slice(0, 300)}`)
    }
  }

  /** Buffer do objeto, ou null se não existir */
  async get (key) {
    const res = await this._send('GET', key)
    if (res.status === 404) return null
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`S3 GET ${key} → ${res.status} ${res.body.toString().slice(0, 300)}`)
    }
    return res.body
  }

  async delete (key) {
    const res = await this._send('DELETE', key)
    if ((res.status < 200 || res.status >= 300) && res.status !== 404) {
      throw new Error(`S3 DELETE ${key} → ${res.status} ${res.body.toString().slice(0, 300)}`)
    }
  }
}

module.exports = { ObjectStorage, s3ConfigFromEnv, signS3, encodeKey }

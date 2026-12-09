/**
 * 海拔高度 · 逆地理自有后端（V1）
 *
 * - 小程序只请求本服务，不直连公共 Nominatim
 * - 强制自定义 User-Agent / Referer
 * - 内存缓存 + 全进程限流（公共实例政策约 1 req/s 整应用上限）
 * - 生产环境请将 NOMINATIM_BASE 切到自建 Nominatim
 *
 * 政策：https://operations.osmfoundation.org/policies/nominatim/ （检索 2026-12-09）
 * 署名：https://www.openstreetmap.org/copyright
 */

const http = require('http')
const https = require('https')
const { URL } = require('url')

const PORT = Number(process.env.PORT || 8787)
const NOMINATIM_BASE = (
  process.env.NOMINATIM_BASE || 'https://nominatim.openstreetmap.org'
).replace(/\/$/, '')
const USER_AGENT =
  process.env.NOMINATIM_UA ||
  'HaiBaGaoDu/1.0 (https://github.com/JaggerNa/hai-ba-gao-du; replace-with-contact-email)'
const REFERER =
  process.env.NOMINATIM_REFERER || 'https://github.com/JaggerNa/hai-ba-gao-du'
/** 最小间隔：公共实例务必 ≥1000ms；自建可调低 */
const MIN_INTERVAL_MS = Number(process.env.MIN_INTERVAL_MS || 1100)
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 30 * 60 * 1000)
/** 坐标量化位数，增大命中率、减少打源站 */
const COORD_PRECISION = Number(process.env.COORD_PRECISION || 4)

const cache = new Map()
let lastUpstreamAt = 0
let upstreamQueue = Promise.resolve()

function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store'
  })
  res.end(payload)
}

function cacheKey(lat, lon) {
  return `${Number(lat).toFixed(COORD_PRECISION)},${Number(lon).toFixed(COORD_PRECISION)}`
}

function getCached(key) {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return hit.data
}

function setCached(key, data) {
  cache.set(key, { ts: Date.now(), data })
  // 简单防无限增长
  if (cache.size > 5000) {
    const first = cache.keys().next().value
    cache.delete(first)
  }
}

function upstreamGet(pathWithQuery) {
  const run = () =>
    new Promise((resolve, reject) => {
      const wait = Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastUpstreamAt))
      setTimeout(() => {
        const url = new URL(pathWithQuery, NOMINATIM_BASE)
        const lib = url.protocol === 'http:' ? http : https
        const req = lib.request(
          url,
          {
            method: 'GET',
            headers: {
              'User-Agent': USER_AGENT,
              Referer: REFERER,
              Accept: 'application/json'
            },
            timeout: 10000
          },
          (resp) => {
            let raw = ''
            resp.setEncoding('utf8')
            resp.on('data', (chunk) => {
              raw += chunk
            })
            resp.on('end', () => {
              lastUpstreamAt = Date.now()
              if (resp.statusCode && resp.statusCode >= 400) {
                const hint =
                  resp.statusCode === 403
                    ? '（常见原因：UA 不合规、出口 IP 被拒、或须改用自建 Nominatim）'
                    : ''
                reject(
                  new Error(
                    `上游 HTTP ${resp.statusCode}${hint}${raw ? ': ' + raw.slice(0, 160) : ''}`
                  )
                )
                return
              }
              try {
                resolve(JSON.parse(raw))
              } catch (e) {
                reject(e)
              }
            })
          }
        )
        req.on('error', reject)
        req.on('timeout', () => {
          req.destroy()
          reject(new Error('上游超时'))
        })
        req.end()
      }, wait)
    })

  const job = upstreamQueue.then(run, run)
  upstreamQueue = job.then(
    () => undefined,
    () => undefined
  )
  return job
}

function normalize(payload) {
  const address = payload.address || {}
  return {
    ok: true,
    displayName: payload.display_name || '',
    address,
    attribution: '© OpenStreetMap contributors',
    licence: 'ODbL',
    copyrightUrl: 'https://www.openstreetmap.org/copyright',
    source: NOMINATIM_BASE
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)

  if (req.method === 'GET' && url.pathname === '/health') {
    sendJson(res, 200, {
      ok: true,
      nominatimBase: NOMINATIM_BASE,
      minIntervalMs: MIN_INTERVAL_MS,
      cacheEntries: cache.size,
      note: '生产请自建 Nominatim，勿长期依赖公共实例自动流量'
    })
    return
  }

  if (req.method === 'GET' && url.pathname === '/api/reverse') {
    const lat = Number(url.searchParams.get('lat'))
    const lon = Number(url.searchParams.get('lon') || url.searchParams.get('lng'))
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      sendJson(res, 400, { ok: false, error: '需要有效 lat/lon' })
      return
    }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      sendJson(res, 400, { ok: false, error: '坐标超出范围' })
      return
    }

    const key = cacheKey(lat, lon)
    const cached = getCached(key)
    if (cached) {
      sendJson(res, 200, Object.assign({}, cached, { cached: true }))
      return
    }

    try {
      const path =
        `/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}` +
        `&lon=${encodeURIComponent(lon)}&addressdetails=1&accept-language=zh`
      const raw = await upstreamGet(path)
      const normalized = normalize(raw)
      setCached(key, normalized)
      sendJson(res, 200, Object.assign({}, normalized, { cached: false }))
    } catch (err) {
      const msg = (err && err.message) || '逆地理失败'
      const status = /频繁|rate|429/i.test(msg) ? 429 : 502
      sendJson(res, status, { ok: false, error: msg })
    }
    return
  }

  sendJson(res, 404, { ok: false, error: 'not found' })
})

server.listen(PORT, () => {
  console.log(`[hai-ba-reverse] listening on :${PORT}`)
  console.log(`[hai-ba-reverse] NOMINATIM_BASE=${NOMINATIM_BASE}`)
  console.log(`[hai-ba-reverse] MIN_INTERVAL_MS=${MIN_INTERVAL_MS}`)
  console.log(
    '[hai-ba-reverse] V1 可用公共 Nominatim 做低流量手刷验证；生产请自建并更换 NOMINATIM_BASE'
  )
})

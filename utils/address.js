const { getSettings } = require('./settings')

const CACHE_KEY = 'hai_ba_addr_cache_v1'
/** 同位置缓存时长（毫秒）；公共 Nominatim 阶段务必拉长 */
const CACHE_TTL_MS = 30 * 60 * 1000
/** 位移超过该距离（米）才允许在「刷新」时视为新点 */
const MOVE_THRESHOLD_M = 80

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

function readCache() {
  try {
    return wx.getStorageSync(CACHE_KEY) || null
  } catch (e) {
    return null
  }
}

function writeCache(entry) {
  try {
    wx.setStorageSync(CACHE_KEY, entry)
  } catch (e) {
    // ignore
  }
}

/**
 * 从本地缓存取地址（不打网）
 */
function getCachedAddress(lat, lng) {
  const cache = readCache()
  if (!cache || typeof cache.lat !== 'number') return null
  if (Date.now() - (cache.ts || 0) > CACHE_TTL_MS) return null
  if (haversineM(lat, lng, cache.lat, cache.lng) > MOVE_THRESHOLD_M) return null
  return cache.address || null
}

/**
 * 调用自有后端逆地理。禁止前端直连 nominatim.openstreetmap.org。
 * 政策摘要见 docs/OpenStreetMap使用说明.md
 *
 * @param {number} lat
 * @param {number} lng
 * @param {{ force?: boolean }} options force=true 表示用户手点刷新
 */
function fetchAddress(lat, lng, options) {
  const opts = options || {}
  const cached = getCachedAddress(lat, lng)
  if (cached && !opts.force) {
    return Promise.resolve({ address: cached, fromCache: true })
  }

  const settings = getSettings()
  const base = (settings.reverseGeocodeBaseUrl || '').replace(/\/$/, '')
  if (!base) {
    return Promise.reject(
      new Error('未配置逆地理服务地址。请在设置中填写自有后端根 URL。')
    )
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${base}/api/reverse`,
      method: 'GET',
      data: {
        lat,
        lon: lng
      },
      timeout: 12000,
      success(res) {
        if (res.statusCode === 429) {
          reject(new Error('请求过于频繁，请稍后再试'))
          return
        }
        if (res.statusCode !== 200 || !res.data || !res.data.ok) {
          reject(new Error((res.data && res.data.error) || '逆地理失败'))
          return
        }
        const address = normalizeAddress(res.data)
        writeCache({
          lat,
          lng,
          ts: Date.now(),
          address
        })
        resolve({ address, fromCache: false })
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

function normalizeAddress(payload) {
  const a = payload.address || {}
  // Nominatim 中国结果字段不稳定：有的市在 city，有的只有 state；区可能在 city/suburb
  const province = a.state || a.province || a.region || ''
  const city =
    a.city || a.town || a.municipality || a.county || a.city_district || ''
  const district =
    a.city_district ||
    a.district ||
    a.suburb ||
    a.borough ||
    (a.city && a.suburb ? a.suburb : '') ||
    ''
  return {
    displayName: payload.displayName || payload.display_name || '',
    province,
    city,
    town: a.town || '',
    district,
    county: a.county || '',
    road: a.road || a.pedestrian || a.footway || '',
    street: a.street || '',
    neighbourhood:
      a.neighbourhood || a.quarter || a.residential || a.hamlet || '',
    suburb: a.suburb || '',
    attribution: payload.attribution || '© OpenStreetMap contributors',
    licence: payload.licence || 'ODbL'
  }
}

module.exports = {
  CACHE_TTL_MS,
  MOVE_THRESHOLD_M,
  getCachedAddress,
  fetchAddress,
  normalizeAddress
}

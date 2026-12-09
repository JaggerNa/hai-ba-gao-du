const M_TO_FT = 3.28084

/**
 * 十进制度 → 度分秒
 * @param {number} decimal
 * @param {'lat'|'lng'} kind
 */
function toDms(decimal, kind) {
  if (typeof decimal !== 'number' || Number.isNaN(decimal)) {
    return '--'
  }
  const absolute = Math.abs(decimal)
  let degrees = Math.floor(absolute)
  let minutesFloat = (absolute - degrees) * 60
  let minutes = Math.floor(minutesFloat)
  let seconds = (minutesFloat - minutes) * 60
  // 处理 60″ / 60′ 进位，避免 53'60.0"
  if (seconds >= 59.95) {
    seconds = 0
    minutes += 1
  }
  if (minutes >= 60) {
    minutes = 0
    degrees += 1
  }
  let hemi
  if (kind === 'lat') {
    hemi = decimal >= 0 ? 'N' : 'S'
  } else {
    hemi = decimal >= 0 ? 'E' : 'W'
  }
  return `${degrees}°${minutes}'${seconds.toFixed(1)}"${hemi}`
}

/**
 * @param {number} lat
 * @param {number} lng
 * @param {'dd'|'dms'} format
 */
function formatCoords(lat, lng, format) {
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return { latText: '--', lngText: '--', combined: '经纬度未知' }
  }
  if (format === 'dms') {
    const latText = toDms(lat, 'lat')
    const lngText = toDms(lng, 'lng')
    return { latText, lngText, combined: `${latText}  ${lngText}` }
  }
  const latText = `${lat.toFixed(5)}°`
  const lngText = `${lng.toFixed(5)}°`
  return { latText, lngText, combined: `${latText} / ${lngText}` }
}

/**
 * @param {number|null|undefined} meters
 * @param {'m'|'ft'} unit
 */
function formatAltitude(meters, unit) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) {
    return { valueText: '--', unitLabel: unit === 'ft' ? '英尺' : '米', raw: null }
  }
  if (unit === 'ft') {
    return {
      valueText: (meters * M_TO_FT).toFixed(1),
      unitLabel: '英尺',
      raw: meters * M_TO_FT
    }
  }
  return {
    valueText: meters.toFixed(1),
    unitLabel: '米',
    raw: meters
  }
}

/**
 * 方位角 → 中文方向
 * @param {number} degree 0–360，面对方向（wx.onCompassChange）
 * 来源：https://developers.weixin.qq.com/miniprogram/dev/api/device/compass/wx.onCompassChange.html （检索 2026-12-09）
 */
function bearingToChinese(degree) {
  if (typeof degree !== 'number' || Number.isNaN(degree)) {
    return '--'
  }
  const dirs = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const idx = Math.round((((degree % 360) + 360) % 360) / 45) % 8
  return dirs[idx]
}

/**
 * 方位角 → 英文缩写
 */
function bearingToAbbr(degree) {
  if (typeof degree !== 'number' || Number.isNaN(degree)) {
    return '--'
  }
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const idx = Math.round((((degree % 360) + 360) % 360) / 45) % 8
  return dirs[idx]
}

/**
 * 根据后端返回的分层地址与设置拼展示文案；无小区时降级。
 * @param {object|null} address
 * @param {'city_district'|'detail'} format
 */
function formatAddressDisplay(address, format) {
  if (!address) {
    return { primary: '', secondary: '', hasAddress: false }
  }
  const province = address.province || ''
  const city = address.city || address.town || ''
  const district = address.district || address.county || ''
  const road = address.road || address.street || ''
  const neighbourhood =
    address.neighbourhood ||
    address.suburb ||
    address.quarter ||
    address.residential ||
    ''

  if (format === 'city_district') {
    const parts = []
    if (city) parts.push(city)
    if (district && district !== city) parts.push(district)
    if (!parts.length && province) parts.push(province)
    const primary = parts.join('·')
    return {
      primary: primary || address.displayName || '',
      secondary: '',
      hasAddress: !!(primary || address.displayName)
    }
  }

  // detail：尽量拼全，缺小区则只到能解析的一级
  const detailParts = []
  if (province) detailParts.push(province)
  if (city && city !== province) detailParts.push(city)
  if (district && district !== city) detailParts.push(district)
  if (road) detailParts.push(road)
  if (neighbourhood) detailParts.push(neighbourhood)

  const primary = detailParts.length
    ? detailParts.join('')
    : address.displayName || ''
  const secondary = neighbourhood ? '' : road ? '（暂无小区级地址）' : '（地址较粗，仅供参考）'

  return {
    primary,
    secondary,
    hasAddress: !!primary,
    missingNeighbourhood: !neighbourhood
  }
}

function pad2(n) {
  return n < 10 ? `0${n}` : `${n}`
}

function formatDateTime(date) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}

function formatClock(date) {
  const d = date instanceof Date ? date : new Date(date)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

module.exports = {
  M_TO_FT,
  toDms,
  formatCoords,
  formatAltitude,
  bearingToChinese,
  bearingToAbbr,
  formatAddressDisplay,
  formatDateTime,
  formatClock
}

const M_TO_FT = 3.28084

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const WEEKDAYS_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/**
 * 十进制度 → 度分秒（英制半球后缀）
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
  return `${degrees}°${minutes}'${seconds.toFixed(0)}"${hemi}`
}

/**
 * 中文前缀度分秒：北纬 / 东经
 */
function toDmsChinese(decimal, kind) {
  if (typeof decimal !== 'number' || Number.isNaN(decimal)) {
    return '--'
  }
  const absolute = Math.abs(decimal)
  let degrees = Math.floor(absolute)
  let minutesFloat = (absolute - degrees) * 60
  let minutes = Math.floor(minutesFloat)
  let seconds = Math.round((minutesFloat - minutes) * 60)
  if (seconds >= 60) {
    seconds = 0
    minutes += 1
  }
  if (minutes >= 60) {
    minutes = 0
    degrees += 1
  }
  const prefix =
    kind === 'lat' ? (decimal >= 0 ? '北纬' : '南纬') : decimal >= 0 ? '东经' : '西经'
  return `${prefix} ${degrees}°${minutes}'${seconds}"`
}

/**
 * @param {number} lat
 * @param {number} lng
 * @param {'dd'|'dms'} format
 */
function formatCoords(lat, lng, format) {
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return { latText: '--', lngText: '--', combined: '经纬度未知', cameraCombined: '' }
  }
  if (format === 'dms') {
    const latText = toDmsChinese(lat, 'lat')
    const lngText = toDmsChinese(lng, 'lng')
    return {
      latText,
      lngText,
      combined: `${latText} ${lngText}`,
      cameraCombined: `${lngText} ${latText}`
    }
  }
  const latText = `${lat.toFixed(5)}°`
  const lngText = `${lng.toFixed(5)}°`
  return {
    latText: `北纬 ${latText}`,
    lngText: `东经 ${lngText}`,
    combined: `北纬 ${latText} 东经 ${lngText}`,
    cameraCombined: `东经 ${lngText} 北纬 ${latText}`
  }
}

/**
 * @param {number|null|undefined} meters
 * @param {'m'|'ft'} unit
 * @param {{ decimals?: number }} options
 */
function formatAltitude(meters, unit, options) {
  const decimals = options && typeof options.decimals === 'number' ? options.decimals : 1
  if (typeof meters !== 'number' || Number.isNaN(meters)) {
    return { valueText: '--', unitLabel: unit === 'ft' ? '英尺' : '米', raw: null, shortUnit: unit === 'ft' ? 'ft' : 'm' }
  }
  if (unit === 'ft') {
    const raw = meters * M_TO_FT
    return {
      valueText: raw.toFixed(decimals),
      unitLabel: '英尺',
      shortUnit: 'ft',
      raw
    }
  }
  // 首页大字常用整数；保留 decimals 可配置
  const shown =
    decimals === 0 ? String(Math.round(meters)) : meters.toFixed(decimals)
  return {
    valueText: shown,
    unitLabel: '米',
    shortUnit: 'm',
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
 * @param {'province_street'|'detail'|'city_district'} format
 */
function formatAddressDisplay(address, format) {
  if (!address) {
    return { primary: '', secondary: '', placeName: '', hasAddress: false }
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
  // 街道名：尽量用 suburb/district 作「清名桥街道」一类
  const streetLike =
    address.suburb ||
    (district && /街道|镇|乡/.test(district) ? district : '') ||
    neighbourhood ||
    ''

  const placeName = neighbourhood || ''

  if (format === 'detail') {
    const detailParts = []
    if (province) detailParts.push(province)
    if (city && city !== province) detailParts.push(city)
    if (district && district !== city) detailParts.push(district)
    if (road) detailParts.push(road)
    if (neighbourhood) detailParts.push(neighbourhood)

    const primary = detailParts.length
      ? detailParts.join('')
      : address.displayName || ''
    const secondary = neighbourhood
      ? ''
      : road
        ? '（暂无小区级地址）'
        : '（地址较粗，仅供参考）'

    return {
      primary,
      secondary,
      placeName,
      headerLine: primary,
      hasAddress: !!primary,
      missingNeighbourhood: !neighbourhood
    }
  }

  // province_street（及旧 city_district）：省市街道，用 · 分隔
  const parts = []
  if (province) parts.push(province)
  if (city && city !== province) parts.push(city)
  if (streetLike && streetLike !== city && streetLike !== province) {
    parts.push(streetLike)
  } else if (district && district !== city) {
    parts.push(district)
  }

  const primary = parts.length ? parts.join(' · ') : address.displayName || ''
  // 相机水印用市·区
  const cityDistrict = [city, district].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i)
  const cameraPlace = cityDistrict.join(' · ')

  return {
    primary,
    secondary: '',
    placeName,
    headerLine: primary,
    cameraPlace: cameraPlace || primary,
    shortPlace: [city, streetLike || district].filter(Boolean).join(' · '),
    hasAddress: !!(primary || address.displayName)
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

/**
 * 水印用：大号时间 + 星期 + 日期
 */
function formatWatermarkTime(date) {
  const d = date instanceof Date ? date : new Date(date)
  return {
    time: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
    weekday: WEEKDAYS[d.getDay()],
    date: `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`
  }
}

/**
 * 日光页日期行：12月10日 周四
 */
function formatSunDateLine(date) {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${WEEKDAYS_SHORT[d.getDay()]}`
}

function getStatusBarHeight() {
  try {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    return info.statusBarHeight || 20
  } catch (e) {
    return 20
  }
}

module.exports = {
  M_TO_FT,
  toDms,
  toDmsChinese,
  formatCoords,
  formatAltitude,
  bearingToChinese,
  bearingToAbbr,
  formatAddressDisplay,
  formatDateTime,
  formatClock,
  formatWatermarkTime,
  formatSunDateLine,
  getStatusBarHeight
}

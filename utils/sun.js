/**
 * 离线日出日落与黄金/蓝调时段（±30 分钟）
 * 球面天文近似（NOAA Solar Calculator 常用公式族），仅供摄影参考。
 * 产品锁定：黄金/蓝调均取日出、日落时刻前后各 30 分钟。
 * 来源约束：docs/轻量对标实现方案.md §3.5（2026-12-09）
 */

const WINDOW_MS = 30 * 60 * 1000

function toRad(d) {
  return (d * Math.PI) / 180
}

function toDeg(r) {
  return (r * 180) / Math.PI
}

/**
 * 指定日历日（按「本地日期」年月日）的日出/日落 UTC Date
 * @param {number} lat
 * @param {number} lng 东经为正
 * @param {Date} date
 */
function calcSunTimes(lat, lng, date) {
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return null
  }
  if (lat < -89.9 || lat > 89.9) {
    return null
  }

  const d = date instanceof Date ? date : new Date(date)
  // 用本地年月日，使「今日」与用户手机日历一致
  const y = d.getFullYear()
  const m = d.getMonth()
  const day = d.getDate()

  // 该本地日的正午近似用 UTC 日序（以本地日历构造的 UTC 正午作基准日）
  const noonUtc = Date.UTC(y, m, day, 12, 0, 0)
  const jc = (noonUtc / 86400000 + 2440587.5 - 2451545) / 36525

  const geomMeanLong =
    (280.46646 + jc * (36000.76983 + jc * 0.0003032)) % 360
  const geomMeanAnom =
    357.52911 + jc * (35999.05029 - 0.0001537 * jc)
  const eccent =
    0.016708634 - jc * (0.000042037 + 0.0000001267 * jc)
  const sunEqCtr =
    Math.sin(toRad(geomMeanAnom)) *
      (1.914602 - jc * (0.004817 + 0.000014 * jc)) +
    Math.sin(toRad(2 * geomMeanAnom)) * (0.019993 - 0.000101 * jc) +
    Math.sin(toRad(3 * geomMeanAnom)) * 0.000289
  const sunTrueLong = geomMeanLong + sunEqCtr
  const sunAppLong =
    sunTrueLong -
    0.00569 -
    0.00478 * Math.sin(toRad(125.04 - 1934.136 * jc))
  const meanObliq =
    23 +
    (26 + (21.448 - jc * (46.815 + jc * (0.00059 - jc * 0.001813))) / 60) /
      60
  const obliqCorr =
    meanObliq + 0.00256 * Math.cos(toRad(125.04 - 1934.136 * jc))
  const declin = toDeg(
    Math.asin(Math.sin(toRad(obliqCorr)) * Math.sin(toRad(sunAppLong)))
  )

  const varY = Math.tan(toRad(obliqCorr / 2)) ** 2
  const eqTime =
    4 *
    toDeg(
      varY * Math.sin(2 * toRad(geomMeanLong)) -
        2 * eccent * Math.sin(toRad(geomMeanAnom)) +
        4 *
          eccent *
          varY *
          Math.sin(toRad(geomMeanAnom)) *
          Math.cos(2 * toRad(geomMeanLong)) -
        0.5 * varY * varY * Math.sin(4 * toRad(geomMeanLong)) -
        1.25 * eccent * eccent * Math.sin(2 * toRad(geomMeanAnom))
    )

  const hourAngleCos =
    (Math.sin(toRad(-0.833)) -
      Math.sin(toRad(lat)) * Math.sin(toRad(declin))) /
    (Math.cos(toRad(lat)) * Math.cos(toRad(declin)))

  if (hourAngleCos < -1 || hourAngleCos > 1) {
    return null
  }

  const hourAngle = toDeg(Math.acos(hourAngleCos))
  const solarNoonMin = 720 - 4 * lng - eqTime
  const sunriseMin = solarNoonMin - hourAngle * 4
  const sunsetMin = solarNoonMin + hourAngle * 4

  // 上述分钟数相对「UTC 日 0:00」且已含经度；以本地日历日的 UTC 日期 0 点为锚
  const dayStartUtc = Date.UTC(y, m, day, 0, 0, 0)

  function minutesToDate(mins) {
    return new Date(dayStartUtc + mins * 60000)
  }

  return {
    sunrise: minutesToDate(sunriseMin),
    sunset: minutesToDate(sunsetMin),
    solarNoon: minutesToDate(solarNoonMin)
  }
}

/**
 * 构建黄金/蓝调窗口与状态倒计时
 */
function buildSunSchedule(lat, lng, nowInput) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput || Date.now())
  const times = calcSunTimes(lat, lng, now)
  if (!times) {
    return {
      ok: false,
      message: '当前纬度今日无常规日出日落（或坐标无效）'
    }
  }

  const { sunrise, sunset } = times
  const goldenMorning = {
    start: new Date(sunrise.getTime() - WINDOW_MS),
    end: new Date(sunrise.getTime() + WINDOW_MS),
    label: '清晨黄金时刻'
  }
  const goldenEvening = {
    start: new Date(sunset.getTime() - WINDOW_MS),
    end: new Date(sunset.getTime() + WINDOW_MS),
    label: '傍晚黄金时刻'
  }
  const blueMorning = {
    start: new Date(sunrise.getTime() - WINDOW_MS),
    end: sunrise,
    label: '清晨蓝调时刻'
  }
  const blueEvening = {
    start: sunset,
    end: new Date(sunset.getTime() + WINDOW_MS),
    label: '傍晚蓝调时刻'
  }

  const events = [
    { at: blueMorning.start, name: '清晨蓝调开始' },
    { at: sunrise, name: '日出' },
    { at: goldenMorning.end, name: '清晨黄金结束' },
    { at: goldenEvening.start, name: '傍晚黄金开始' },
    { at: sunset, name: '日落' },
    { at: blueEvening.end, name: '傍晚蓝调结束' }
  ].sort((a, b) => a.at - b.at)

  let currentStatus = '日间'
  const t = now.getTime()
  if (t >= blueMorning.start.getTime() && t < sunrise.getTime()) {
    currentStatus = '清晨蓝调'
  } else if (t >= sunrise.getTime() && t <= goldenMorning.end.getTime()) {
    currentStatus = '清晨黄金'
  } else if (t >= goldenEvening.start.getTime() && t < sunset.getTime()) {
    currentStatus = '傍晚黄金'
  } else if (t >= sunset.getTime() && t <= blueEvening.end.getTime()) {
    currentStatus = '傍晚蓝调'
  } else if (t < blueMorning.start.getTime()) {
    currentStatus = '日出前'
  } else if (t > blueEvening.end.getTime()) {
    currentStatus = '日落后'
  }

  let next = null
  for (let i = 0; i < events.length; i++) {
    if (events[i].at.getTime() > t) {
      next = events[i]
      break
    }
  }
  if (!next) {
    next = { at: null, name: '今日时段已结束' }
  }

  return {
    ok: true,
    sunrise,
    sunset,
    goldenMorning,
    goldenEvening,
    blueMorning,
    blueEvening,
    currentStatus,
    next,
    windowMinutes: 30,
    disclaimer:
      '时段为日出/日落前后各约 30 分钟的近似推算，仅供参考，非专业摄影气象结论。'
  }
}

function formatCountdown(ms) {
  if (ms == null || ms < 0) return '--'
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) {
    return `${h}小时${m}分${s}秒`
  }
  return `${m}分${s}秒`
}

module.exports = {
  WINDOW_MS,
  calcSunTimes,
  buildSunSchedule,
  formatCountdown
}

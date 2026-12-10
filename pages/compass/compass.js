const { startCompass, stopCompass } = require('../../utils/compass')
const {
  bearingToChinese,
  formatAddressDisplay,
  getStatusBarHeight
} = require('../../utils/format')
const { getSettings } = require('../../utils/settings')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

function buildTicks() {
  const ticks = []
  for (let deg = 0; deg < 360; deg += 1) {
    let kind = '1'
    if (deg % 10 === 0) kind = '10'
    else if (deg % 5 === 0) kind = '5'
    ticks.push({ deg, kind })
  }
  return ticks
}

function buildLabels() {
  const labels = []
  for (let deg = 30; deg < 360; deg += 30) {
    if (deg % 90 === 0) continue
    labels.push({ deg, text: String(deg) })
  }
  return labels
}

function accuracyLabel(acc) {
  if (typeof acc === 'number') {
    if (acc <= 15 || acc === 0) return '水平精度良好'
    if (acc === 1) return '水平精度高'
    if (acc === 2) return '水平精度中'
    if (acc === 3) return '水平精度低'
    return `罗盘精度 ${acc}`
  }
  if (typeof acc === 'string') {
    const map = {
      high: '水平精度良好',
      medium: '水平精度中等',
      low: '水平精度偏低',
      unreliable: '水平精度不可靠'
    }
    return map[acc] || `水平精度 ${acc}`
  }
  return '水平精度 —'
}

Page({
  data: {
    statusBarHeight: 20,
    direction: 0,
    degreeText: '--',
    dirText: '--',
    compassAccuracyText: '水平精度 —',
    verticalAccuracyText: '—',
    placeText: '',
    ticks: buildTicks(),
    labels: buildLabels()
  },

  onLoad() {
    this.setData({ statusBarHeight: getStatusBarHeight() })
  },

  onShow() {
    startCompass((res) => {
      const d = typeof res.direction === 'number' ? res.direction : 0
      this.setData({
        direction: d,
        degreeText: d.toFixed(0),
        dirText: bearingToChinese(d),
        compassAccuracyText: accuracyLabel(res.accuracy)
      })
    })
    this.loadVerticalAccuracy()
    this.loadPlace()
  },

  onHide() {
    stopCompass()
  },

  onUnload() {
    stopCompass()
  },

  loadPlace() {
    const app = getApp()
    const address = app.globalData.address
    const settings = getSettings()
    if (address) {
      const fmt = formatAddressDisplay(address, settings.addressFormat)
      this.setData({
        placeText: fmt.shortPlace || fmt.primary || ''
      })
    }
  },

  loadVerticalAccuracy() {
    const app = getApp()
    const loc = app.globalData.location
    if (loc && typeof loc.verticalAccuracy === 'number') {
      this.setVertical(loc.verticalAccuracy)
      return
    }
    ensureLocationAuth()
      .then(() => getLocationOnce())
      .then((fresh) => {
        app.setLocation(fresh)
        this.setVertical(fresh.verticalAccuracy)
      })
      .catch(() => {
        this.setData({ verticalAccuracyText: '—' })
      })
  },

  setVertical(v) {
    if (typeof v !== 'number' || v === 0) {
      this.setData({ verticalAccuracyText: '—' })
      return
    }
    this.setData({ verticalAccuracyText: `±${v.toFixed(1)}米` })
  }
})

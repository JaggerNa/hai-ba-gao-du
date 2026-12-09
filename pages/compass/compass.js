const { startCompass, stopCompass } = require('../../utils/compass')
const { bearingToChinese, bearingToAbbr } = require('../../utils/format')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

Page({
  data: {
    direction: 0,
    degreeText: '--',
    dirText: '--',
    dirAbbr: '--',
    compassAccuracyText: '--',
    verticalAccuracyText: '--'
  },

  onShow() {
    startCompass((res) => {
      const d = typeof res.direction === 'number' ? res.direction : 0
      let accText = '--'
      if (typeof res.accuracy === 'number') {
        accText = String(res.accuracy)
      } else if (typeof res.accuracy === 'string') {
        accText = res.accuracy
      }
      this.setData({
        direction: d,
        degreeText: d.toFixed(0),
        dirText: bearingToChinese(d),
        dirAbbr: bearingToAbbr(d),
        compassAccuracyText: accText
      })
    })
    this.loadVerticalAccuracy()
  },

  onHide() {
    stopCompass()
  },

  onUnload() {
    stopCompass()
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
        this.setData({ verticalAccuracyText: '暂无定位' })
      })
  },

  setVertical(v) {
    if (typeof v !== 'number') {
      this.setData({ verticalAccuracyText: '暂无' })
      return
    }
    if (v === 0) {
      this.setData({
        verticalAccuracyText: '0（本机未提供 / Android 常见）'
      })
      return
    }
    this.setData({ verticalAccuracyText: `±${v.toFixed(1)} 米` })
  }
})

const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')
const { startCompass, stopCompass } = require('../../utils/compass')
const { getSettings } = require('../../utils/settings')
const {
  formatAltitude,
  formatCoords,
  formatAddressDisplay,
  getStatusBarHeight
} = require('../../utils/format')
const { fetchAddress, getCachedAddress } = require('../../utils/address')

Page({
  data: {
    statusBarHeight: 20,
    altitudeText: '--',
    altitudeUnit: '米',
    accuracyText: '--',
    showAccuracy: true,
    coordsText: '--',
    headerAddress: '定位中…',
    placeName: '',
    weatherText: '—',
    direction: 0,
    locating: false
  },

  onLoad() {
    this.setData({ statusBarHeight: getStatusBarHeight() })
  },

  onShow() {
    this.applySettingsDisplay()
    this.refreshLocation({ silentAddress: true })
    startCompass((res) => {
      this.setData({ direction: res.direction || 0 })
      const app = getApp()
      if (app) {
        app.globalData.compassDirection = res.direction
      }
    })
  },

  onHide() {
    stopCompass()
  },

  onUnload() {
    stopCompass()
  },

  applySettingsDisplay() {
    const settings = getSettings()
    const app = getApp()
    const loc = app.globalData.location
    this.setData({ showAccuracy: !!settings.showAltitudeAccuracy })
    if (loc) {
      this.renderLocation(loc, settings)
      this.renderAddress(app.globalData.address, settings)
    } else {
      const alt = formatAltitude(null, settings.altitudeUnit, { decimals: 0 })
      this.setData({ altitudeUnit: alt.unitLabel })
    }
  },

  renderLocation(loc, settings) {
    const s = settings || getSettings()
    const alt = formatAltitude(loc.altitude, s.altitudeUnit, { decimals: 0 })
    const coords = formatCoords(loc.latitude, loc.longitude, s.coordFormat)
    const acc =
      typeof loc.horizontalAccuracy === 'number'
        ? loc.horizontalAccuracy
        : loc.accuracy
    this.setData({
      altitudeText: alt.valueText,
      altitudeUnit: alt.unitLabel,
      accuracyText: typeof acc === 'number' ? `±${acc.toFixed(0)}米` : '—',
      coordsText: coords.combined,
      showAccuracy: !!s.showAltitudeAccuracy
    })
  },

  renderAddress(address, settings) {
    const s = settings || getSettings()
    const formatted = formatAddressDisplay(address, s.addressFormat)
    this.setData({
      headerAddress: formatted.headerLine || formatted.primary || '地址未获取',
      placeName: formatted.placeName || ''
    })
  },

  onRefreshLocation() {
    this.refreshLocation({ silentAddress: false, fetchAddr: true })
  },

  refreshLocation(options) {
    const opts = options || {}
    this.setData({ locating: true })
    ensureLocationAuth()
      .then(() => getLocationOnce())
      .then((loc) => {
        const app = getApp()
        app.setLocation(loc)
        this.renderLocation(loc)
        const cached = getCachedAddress(loc.latitude, loc.longitude)
        if (cached) {
          app.setAddress(cached)
          this.renderAddress(cached)
        } else if (opts.fetchAddr) {
          return fetchAddress(loc.latitude, loc.longitude, { force: true })
            .then(({ address }) => {
              app.setAddress(address)
              this.renderAddress(address)
            })
            .catch(() => {
              // 无后端时保留定位结果，地址行提示
              if (!app.globalData.address) {
                this.setData({ headerAddress: '地址未获取', placeName: '' })
              }
            })
        }
        return null
      })
      .catch((err) => {
        wx.showToast({
          title: (err && err.message) || '定位失败',
          icon: 'none'
        })
      })
      .finally(() => {
        this.setData({ locating: false })
      })
  }
})

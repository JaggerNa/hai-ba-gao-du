const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')
const { startCompass, stopCompass } = require('../../utils/compass')
const { getSettings } = require('../../utils/settings')
const {
  formatAltitude,
  formatCoords,
  formatAddressDisplay
} = require('../../utils/format')
const { fetchAddress, getCachedAddress } = require('../../utils/address')

Page({
  data: {
    altitudeText: '--',
    altitudeUnit: '米',
    accuracyText: '--',
    latText: '--',
    lngText: '--',
    direction: 0,
    addressPrimary: '',
    addressSecondary: '',
    osmAttribution: '',
    locating: false,
    addressLoading: false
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
    if (loc) {
      this.renderLocation(loc, settings)
      this.renderAddress(app.globalData.address, settings)
    } else {
      const alt = formatAltitude(null, settings.altitudeUnit)
      this.setData({
        altitudeUnit: alt.unitLabel
      })
    }
  },

  renderLocation(loc, settings) {
    const s = settings || getSettings()
    const alt = formatAltitude(loc.altitude, s.altitudeUnit)
    const coords = formatCoords(loc.latitude, loc.longitude, s.coordFormat)
    const acc =
      typeof loc.horizontalAccuracy === 'number'
        ? loc.horizontalAccuracy
        : loc.accuracy
    this.setData({
      altitudeText: alt.valueText,
      altitudeUnit: alt.unitLabel,
      accuracyText: typeof acc === 'number' ? `±${acc.toFixed(0)} 米` : '--',
      latText: coords.latText,
      lngText: coords.lngText
    })
  },

  renderAddress(address, settings) {
    const s = settings || getSettings()
    const formatted = formatAddressDisplay(address, s.addressFormat)
    this.setData({
      addressPrimary: formatted.primary || '',
      addressSecondary: formatted.secondary || '',
      osmAttribution: address
        ? address.attribution || '地址数据 © OpenStreetMap'
        : ''
    })
  },

  onRefreshLocation() {
    this.refreshLocation({ silentAddress: false })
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
        // 仅用缓存填地址；自动打公共实例不鼓励，见 OSM 说明
        const cached = getCachedAddress(loc.latitude, loc.longitude)
        if (cached) {
          app.setAddress(cached)
          this.renderAddress(cached)
        } else if (!opts.silentAddress) {
          // 定位刷新不自动打网；提示用户可手点
        }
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
  },

  onRefreshAddress() {
    const app = getApp()
    const loc = app.globalData.location
    if (!loc) {
      wx.showToast({ title: '请先刷新定位', icon: 'none' })
      return
    }
    this.setData({ addressLoading: true })
    fetchAddress(loc.latitude, loc.longitude, { force: true })
      .then(({ address }) => {
        app.setAddress(address)
        this.renderAddress(address)
        wx.showToast({ title: '地址已更新', icon: 'success' })
      })
      .catch((err) => {
        wx.showToast({
          title: (err && err.message) || '地址获取失败',
          icon: 'none',
          duration: 2500
        })
      })
      .finally(() => {
        this.setData({ addressLoading: false })
      })
  }
})

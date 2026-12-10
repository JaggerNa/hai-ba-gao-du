const { getSettings, saveSettings } = require('../../utils/settings')
const { getStatusBarHeight } = require('../../utils/format')

Page({
  data: {
    statusBarHeight: 20,
    coordFormat: 'dms',
    altitudeUnit: 'm',
    addressFormat: 'province_street',
    showAltitudeAccuracy: true,
    watermarkFollowUnit: true,
    reverseGeocodeBaseUrl: ''
  },

  onLoad() {
    this.setData({ statusBarHeight: getStatusBarHeight() })
  },

  onShow() {
    const s = getSettings()
    this.setData({
      coordFormat: s.coordFormat,
      altitudeUnit: s.altitudeUnit,
      addressFormat: s.addressFormat,
      showAltitudeAccuracy: !!s.showAltitudeAccuracy,
      watermarkFollowUnit: s.watermarkFollowUnit !== false,
      reverseGeocodeBaseUrl: s.reverseGeocodeBaseUrl || ''
    })
  },

  onCoordFormat(e) {
    const coordFormat = e.currentTarget.dataset.value
    saveSettings({ coordFormat })
    this.setData({ coordFormat })
  },

  onAltitudeUnit(e) {
    const altitudeUnit = e.currentTarget.dataset.value
    saveSettings({ altitudeUnit })
    this.setData({ altitudeUnit })
  },

  onAddressFormat(e) {
    const addressFormat = e.currentTarget.dataset.value
    saveSettings({ addressFormat })
    this.setData({ addressFormat })
  },

  onToggleAccuracy() {
    const showAltitudeAccuracy = !this.data.showAltitudeAccuracy
    saveSettings({ showAltitudeAccuracy })
    this.setData({ showAltitudeAccuracy })
  },

  onToggleWmUnit() {
    const watermarkFollowUnit = !this.data.watermarkFollowUnit
    saveSettings({ watermarkFollowUnit })
    this.setData({ watermarkFollowUnit })
  },

  onBaseUrlInput(e) {
    this.setData({ reverseGeocodeBaseUrl: e.detail.value })
  },

  onBaseUrlBlur() {
    saveSettings({
      reverseGeocodeBaseUrl: (this.data.reverseGeocodeBaseUrl || '').trim()
    })
    wx.showToast({ title: '已保存', icon: 'success' })
  }
})

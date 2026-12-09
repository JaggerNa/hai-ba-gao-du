const { getSettings, saveSettings } = require('../../utils/settings')

Page({
  data: {
    coordFormat: 'dd',
    altitudeUnit: 'm',
    addressFormat: 'city_district',
    reverseGeocodeBaseUrl: ''
  },

  onShow() {
    const s = getSettings()
    this.setData({
      coordFormat: s.coordFormat,
      altitudeUnit: s.altitudeUnit,
      addressFormat: s.addressFormat,
      reverseGeocodeBaseUrl: s.reverseGeocodeBaseUrl || ''
    })
  },

  onCoordFormat(e) {
    const coordFormat = e.detail.value
    saveSettings({ coordFormat })
    this.setData({ coordFormat })
  },

  onAltitudeUnit(e) {
    const altitudeUnit = e.detail.value
    saveSettings({ altitudeUnit })
    this.setData({ altitudeUnit })
  },

  onAddressFormat(e) {
    const addressFormat = e.detail.value
    saveSettings({ addressFormat })
    this.setData({ addressFormat })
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

const SETTINGS_KEY = 'hai_ba_settings_v1'

const DEFAULTS = {
  /** 坐标格式：dd | dms */
  coordFormat: 'dd',
  /** 海拔单位：m | ft */
  altitudeUnit: 'm',
  /**
   * 地址显示格式：
   * city_district — 市·区
   * detail — 尽量详细（省市区街道/小区，缺则降级）
   */
  addressFormat: 'city_district',
  /**
   * 逆地理后端根地址（自有服务，勿在前端直连公共 Nominatim）
   * 例：https://your-domain.example.com
   */
  reverseGeocodeBaseUrl: ''
}

function getSettings() {
  try {
    const stored = wx.getStorageSync(SETTINGS_KEY)
    if (stored && typeof stored === 'object') {
      return Object.assign({}, DEFAULTS, stored)
    }
  } catch (e) {
    // ignore
  }
  return Object.assign({}, DEFAULTS)
}

function saveSettings(partial) {
  const next = Object.assign({}, getSettings(), partial || {})
  wx.setStorageSync(SETTINGS_KEY, next)
  const app = getApp()
  if (app && app.refreshSettings) {
    app.refreshSettings()
  }
  return next
}

module.exports = {
  SETTINGS_KEY,
  DEFAULTS,
  getSettings,
  saveSettings
}

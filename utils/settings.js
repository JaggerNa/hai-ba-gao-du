const SETTINGS_KEY = 'hai_ba_settings_v1'

const DEFAULTS = {
  /** 坐标格式：dd | dms */
  coordFormat: 'dms',
  /** 海拔单位：m | ft */
  altitudeUnit: 'm',
  /**
   * 地址显示格式：
   * province_street — 省市街道
   * detail — 详细地址（缺小区则降级）
   * 兼容旧值 city_district → 按省市街道展示
   */
  addressFormat: 'province_street',
  /** 首页是否显示海拔精度 */
  showAltitudeAccuracy: true,
  /** 水印默认单位跟随设置 */
  watermarkFollowUnit: true,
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
      const merged = Object.assign({}, DEFAULTS, stored)
      // 旧版 city_district 映射到省市街道
      if (merged.addressFormat === 'city_district') {
        merged.addressFormat = 'province_street'
      }
      return merged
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

const { getSettings } = require('./utils/settings')

App({
  globalData: {
    settings: null,
    location: null,
    address: null,
    compassDirection: null
  },

  onLaunch() {
    this.globalData.settings = getSettings()
  },

  /** 设置变更后刷新内存中的配置 */
  refreshSettings() {
    this.globalData.settings = getSettings()
    return this.globalData.settings
  },

  setLocation(loc) {
    this.globalData.location = loc
  },

  setAddress(addr) {
    this.globalData.address = addr
  }
})

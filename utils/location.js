/**
 * 定位封装
 * API：wx.getLocation，altitude: true
 * 来源：https://developers.weixin.qq.com/miniprogram/dev/api/location/wx.getLocation.html （检索 2026-12-09）
 * 注意：不做速度展示；verticalAccuracy 在 Android 常为 0。
 */

function getLocationOnce() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      altitude: true,
      isHighAccuracy: true,
      success(res) {
        resolve({
          latitude: res.latitude,
          longitude: res.longitude,
          altitude: res.altitude,
          accuracy: res.accuracy,
          horizontalAccuracy: res.horizontalAccuracy,
          verticalAccuracy: res.verticalAccuracy,
          // speed 故意不向上层暴露给 UI
          timestamp: Date.now()
        })
      },
      fail(err) {
        reject(err)
      }
    })
  })
}

/**
 * 确保已授权位置；未授权时引导打开设置
 */
function ensureLocationAuth() {
  return new Promise((resolve, reject) => {
    wx.getSetting({
      success(settingRes) {
        if (settingRes.authSetting['scope.userLocation']) {
          resolve(true)
          return
        }
        wx.authorize({
          scope: 'scope.userLocation',
          success() {
            resolve(true)
          },
          fail() {
            wx.showModal({
              title: '需要位置权限',
              content: '用于显示当前海拔、经纬度与日光时刻。请在设置中开启位置权限。',
              confirmText: '去设置',
              success(modalRes) {
                if (modalRes.confirm) {
                  wx.openSetting({
                    success(openRes) {
                      if (openRes.authSetting['scope.userLocation']) {
                        resolve(true)
                      } else {
                        reject(new Error('未开启位置权限'))
                      }
                    },
                    fail: reject
                  })
                } else {
                  reject(new Error('用户取消授权'))
                }
              }
            })
          }
        })
      },
      fail: reject
    })
  })
}

module.exports = {
  getLocationOnce,
  ensureLocationAuth
}

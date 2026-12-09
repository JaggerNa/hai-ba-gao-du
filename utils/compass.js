/**
 * 罗盘封装
 * API：wx.startCompass / wx.onCompassChange / wx.stopCompass / wx.offCompassChange
 * 来源：https://developers.weixin.qq.com/miniprogram/dev/api/device/compass/wx.onCompassChange.html （检索 2026-12-09）
 * 约 5 次/秒；accuracy 在 iOS 为 number，Android 为枚举字符串。
 */

let listening = false
let handler = null

function startCompass(onChange) {
  if (listening) {
    stopCompass()
  }
  handler = function (res) {
    if (typeof onChange === 'function') {
      onChange({
        direction: res.direction,
        accuracy: res.accuracy
      })
    }
  }
  wx.onCompassChange(handler)
  if (wx.startCompass) {
    wx.startCompass({
      success() {
        listening = true
      },
      fail() {
        // 部分基础库仅 onCompassChange 即可
        listening = true
      }
    })
  } else {
    listening = true
  }
}

function stopCompass() {
  if (handler && wx.offCompassChange) {
    wx.offCompassChange(handler)
  }
  if (wx.stopCompass) {
    wx.stopCompass({})
  }
  handler = null
  listening = false
}

module.exports = {
  startCompass,
  stopCompass
}

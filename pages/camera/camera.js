const { getSettings } = require('../../utils/settings')
const {
  formatAltitude,
  formatCoords,
  formatAddressDisplay,
  formatWatermarkTime,
  getStatusBarHeight
} = require('../../utils/format')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

const FLASH_CYCLE = ['off', 'on', 'auto', 'torch']
const ASPECT_CYCLE = ['43', 'full', '11']
const ASPECT_LABEL = { full: '全屏', '43': '4:3', '11': '1:1' }
const ADDR_CYCLE = ['city', 'detail', 'none']
const TIMER_CYCLE = [0, 3, 5, 10]

Page({
  data: {
    statusBarHeight: 20,
    cameraReady: false,
    devicePosition: 'back',
    flash: 'off',
    aspect: '43',
    aspectLabel: '4:3',
    addressLevel: 'city',
    timerSec: 0,
    countdown: 0,
    shooting: false,
    wmAltitude: '--',
    wmCoords: '--',
    wmAddress: '',
    wmTime: '',
    wmWeekday: '',
    wmDate: '',
    lastThumb: '',
    canvasWidth: 1080,
    canvasHeight: 1440
  },

  countdownTimer: null,
  clockTimer: null,

  onLoad() {
    this.setData({ statusBarHeight: getStatusBarHeight() })
  },

  onShow() {
    this.ensureCamera()
    this.refreshWmFields()
    this.clockTimer = setInterval(() => {
      const t = formatWatermarkTime(new Date())
      this.setData({
        wmTime: t.time,
        wmWeekday: t.weekday,
        wmDate: t.date
      })
    }, 1000)
  },

  onHide() {
    this.clearCountdown()
    if (this.clockTimer) {
      clearInterval(this.clockTimer)
      this.clockTimer = null
    }
  },

  onUnload() {
    this.onHide()
  },

  ensureCamera() {
    wx.getSetting({
      success: (res) => {
        if (res.authSetting['scope.camera']) {
          this.setData({ cameraReady: true })
          return
        }
        wx.authorize({
          scope: 'scope.camera',
          success: () => this.setData({ cameraReady: true }),
          fail: () => {
            wx.showModal({
              title: '需要摄像头权限',
              content: '水印相机预览与拍照需要使用摄像头。',
              confirmText: '去设置',
              success: (m) => {
                if (m.confirm) {
                  wx.openSetting({
                    success: (s) => {
                      if (s.authSetting['scope.camera']) {
                        this.setData({ cameraReady: true })
                      }
                    }
                  })
                }
              }
            })
          }
        })
      }
    })
  },

  onCameraError(e) {
    console.error('camera error', e)
    wx.showToast({ title: '摄像头不可用', icon: 'none' })
  },

  refreshWmFields() {
    const settings = getSettings()
    const app = getApp()
    const loc = app.globalData.location
    const address = app.globalData.address
    const unit =
      settings.watermarkFollowUnit === false ? 'm' : settings.altitudeUnit
    const alt = formatAltitude(loc && loc.altitude, unit, { decimals: 1 })
    const coords = loc
      ? formatCoords(loc.latitude, loc.longitude, settings.coordFormat)
      : { cameraCombined: '经纬度未知' }

    let wmAddress = ''
    const level = this.data.addressLevel
    if (level !== 'none' && address) {
      const fmt = level === 'detail' ? 'detail' : 'province_street'
      const shown = formatAddressDisplay(address, fmt)
      wmAddress = shown.cameraPlace || shown.shortPlace || shown.primary || ''
    }

    const t = formatWatermarkTime(new Date())
    this.setData({
      wmAltitude: `${alt.valueText}${alt.shortUnit}`,
      wmCoords: coords.cameraCombined || coords.combined,
      wmAddress,
      wmTime: t.time,
      wmWeekday: t.weekday,
      wmDate: t.date
    })

    if (!loc) {
      ensureLocationAuth()
        .then(() => getLocationOnce())
        .then((fresh) => {
          app.setLocation(fresh)
          this.refreshWmFields()
        })
        .catch(() => {})
    }
  },

  toggleFlash() {
    const idx = FLASH_CYCLE.indexOf(this.data.flash)
    const next = FLASH_CYCLE[(idx + 1) % FLASH_CYCLE.length]
    this.setData({ flash: next })
    wx.showToast({
      title: `闪光：${{ off: '关', on: '开', auto: '自动', torch: '常亮' }[next]}`,
      icon: 'none'
    })
  },

  toggleDevice() {
    const next = this.data.devicePosition === 'back' ? 'front' : 'back'
    this.setData({ devicePosition: next })
  },

  cycleAspect() {
    const idx = ASPECT_CYCLE.indexOf(this.data.aspect)
    const next = ASPECT_CYCLE[(idx + 1) % ASPECT_CYCLE.length]
    this.setData({ aspect: next, aspectLabel: ASPECT_LABEL[next] })
  },

  cycleAddressLevel() {
    const idx = ADDR_CYCLE.indexOf(this.data.addressLevel)
    const next = ADDR_CYCLE[(idx + 1) % ADDR_CYCLE.length]
    this.setData({ addressLevel: next })
    this.refreshWmFields()
    wx.showToast({
      title:
        next === 'none' ? '隐藏地点' : next === 'detail' ? '详细地址' : '市·区',
      icon: 'none'
    })
  },

  cycleTimer() {
    const idx = TIMER_CYCLE.indexOf(this.data.timerSec)
    const next = TIMER_CYCLE[(idx + 1) % TIMER_CYCLE.length]
    this.setData({ timerSec: next })
    wx.showToast({
      title: next ? `定时 ${next}s` : '定时关',
      icon: 'none'
    })
  },

  clearCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer)
      this.countdownTimer = null
    }
    this.setData({ countdown: 0 })
  },

  onOpenGallery() {
    if (!this.data.lastThumb) return
    wx.previewImage({
      urls: [this.data.lastThumb],
      current: this.data.lastThumb
    })
  },

  onShutter() {
    if (this.data.shooting) return
    const sec = this.data.timerSec
    if (!sec) {
      this.takeAndSave()
      return
    }
    this.clearCountdown()
    this.setData({ countdown: sec })
    this.countdownTimer = setInterval(() => {
      const left = this.data.countdown - 1
      if (left <= 0) {
        this.clearCountdown()
        this.takeAndSave()
      } else {
        this.setData({ countdown: left })
      }
    }, 1000)
  },

  takeAndSave() {
    if (!this.data.cameraReady) {
      wx.showToast({ title: '摄像头未就绪', icon: 'none' })
      return
    }
    this.setData({ shooting: true })
    this.refreshWmFields()
    const ctx = wx.createCameraContext()
    ctx.takePhoto({
      quality: 'high',
      success: (res) => {
        this.composeWatermark(res.tempImagePath)
          .then((outPath) =>
            this.saveToAlbum(outPath).then(() => outPath)
          )
          .then((outPath) => {
            this.setData({ lastThumb: outPath })
            wx.showToast({ title: '已保存到相册', icon: 'success' })
          })
          .catch((err) => {
            wx.showToast({
              title: (err && err.message) || '保存失败',
              icon: 'none'
            })
          })
          .finally(() => this.setData({ shooting: false }))
      },
      fail: () => {
        this.setData({ shooting: false })
        wx.showToast({ title: '拍照失败', icon: 'none' })
      }
    })
  },

  composeWatermark(tempPath) {
    const that = this
    return new Promise((resolve, reject) => {
      wx.getImageInfo({
        src: tempPath,
        success(info) {
          let drawW = info.width
          let drawH = info.height
          let sx = 0
          let sy = 0
          let sw = info.width
          let sh = info.height
          const aspect = that.data.aspect
          if (aspect === '11') {
            const side = Math.min(info.width, info.height)
            sx = Math.floor((info.width - side) / 2)
            sy = Math.floor((info.height - side) / 2)
            sw = side
            sh = side
            drawW = side
            drawH = side
          } else if (aspect === '43') {
            const targetRatio = 3 / 4
            const current = info.width / info.height
            if (current > targetRatio) {
              sw = Math.floor(info.height * targetRatio)
              sx = Math.floor((info.width - sw) / 2)
              drawW = sw
              drawH = info.height
            } else {
              sh = Math.floor(info.width / targetRatio)
              sy = Math.floor((info.height - sh) / 2)
              drawW = info.width
              drawH = sh
            }
          }

          that.setData({ canvasWidth: drawW, canvasHeight: drawH }, () => {
            const canvas = wx.createCanvasContext('wmCanvas')
            canvas.drawImage(tempPath, sx, sy, sw, sh, 0, 0, drawW, drawH)

            const pad = Math.max(18, Math.floor(drawW * 0.045))
            const timeSize = Math.max(42, Math.floor(drawW * 0.075))
            const small = Math.max(16, Math.floor(drawW * 0.028))
            const line = Math.max(18, Math.floor(drawW * 0.032))
            let textY = drawH - pad

            function strokeFill(text, x, y, size, bold) {
              canvas.setFontSize(size)
              canvas.setTextAlign('left')
              canvas.setStrokeStyle('rgba(0,0,0,0.55)')
              canvas.setLineWidth(Math.max(2, Math.floor(size * 0.08)))
              canvas.strokeText(text, x, y)
              canvas.setFillStyle('#ffffff')
              canvas.fillText(text, x, y)
            }

            // bottom-up: coords, altitude, place, then time row
            strokeFill(that.data.wmCoords || '', pad, textY, line)
            textY -= line + 8
            strokeFill(`海拔 ${that.data.wmAltitude}`, pad, textY, line)
            textY -= line + 8
            if (that.data.wmAddress) {
              strokeFill(that.data.wmAddress, pad + Math.floor(small * 1.2), textY, line)
              textY -= line + 14
            } else {
              textY -= 6
            }

            const timeY = textY
            strokeFill(that.data.wmTime, pad, timeY, timeSize, true)
            // approximate time width
            const timeWidth = that.data.wmTime.length * timeSize * 0.62
            const sepX = pad + timeWidth + 10
            canvas.setStrokeStyle('rgba(255,255,255,0.9)')
            canvas.setLineWidth(2)
            canvas.beginPath()
            canvas.moveTo(sepX, timeY - timeSize * 0.85)
            canvas.lineTo(sepX, timeY)
            canvas.stroke()
            const dateX = sepX + 12
            strokeFill(that.data.wmWeekday, dateX, timeY - small - 4, small)
            strokeFill(that.data.wmDate, dateX, timeY, small)

            canvas.draw(false, () => {
              setTimeout(() => {
                wx.canvasToTempFilePath({
                  canvasId: 'wmCanvas',
                  destWidth: drawW,
                  destHeight: drawH,
                  fileType: 'jpg',
                  quality: 0.92,
                  success: (r) => resolve(r.tempFilePath),
                  fail: reject
                })
              }, 80)
            })
          })
        },
        fail: reject
      })
    })
  },

  saveToAlbum(filePath) {
    return new Promise((resolve, reject) => {
      const doSave = () => {
        wx.saveImageToPhotosAlbum({
          filePath,
          success: resolve,
          fail: reject
        })
      }
      wx.getSetting({
        success: (res) => {
          if (res.authSetting['scope.writePhotosAlbum']) {
            doSave()
            return
          }
          wx.authorize({
            scope: 'scope.writePhotosAlbum',
            success: doSave,
            fail: () => {
              wx.showModal({
                title: '需要相册权限',
                content: '请允许写入相册以保存水印照片。',
                confirmText: '去设置',
                success: (m) => {
                  if (m.confirm) {
                    wx.openSetting({
                      success: (s) => {
                        if (s.authSetting['scope.writePhotosAlbum']) {
                          doSave()
                        } else {
                          reject(new Error('未授权相册'))
                        }
                      }
                    })
                  } else {
                    reject(new Error('未授权相册'))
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
})

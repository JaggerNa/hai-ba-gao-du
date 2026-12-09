const { getSettings } = require('../../utils/settings')
const {
  formatAltitude,
  formatCoords,
  formatAddressDisplay,
  formatDateTime
} = require('../../utils/format')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

const FLASH_CYCLE = ['off', 'on', 'auto', 'torch']
const FLASH_LABEL = { off: '关', on: '开', auto: '自动', torch: '常亮' }
const ASPECT_CYCLE = ['full', '43', '11']
const ASPECT_LABEL = { full: '全屏', '43': '4:3', '11': '1:1' }
const STYLE_CYCLE = ['classic', 'minimal', 'card', 'film']
const STYLE_LABEL = {
  classic: '经典',
  minimal: '极简',
  card: '卡片',
  film: '胶片'
}
const ADDR_CYCLE = ['none', 'city', 'detail']
const ADDR_LABEL = { none: '不显示', city: '市·区', detail: '详细' }
const TIMER_CYCLE = [0, 3, 5, 10]
const TIMER_LABEL = { 0: '关', 3: '3秒', 5: '5秒', 10: '10秒' }

Page({
  data: {
    cameraReady: false,
    devicePosition: 'back',
    deviceLabel: '后',
    flash: 'off',
    flashLabel: '关',
    aspect: 'full',
    aspectLabel: '全屏',
    styleId: 'classic',
    styleLabel: '经典',
    addressLevel: 'city',
    addressLevelLabel: '市·区',
    timerSec: 0,
    timerLabel: '关',
    countdown: 0,
    shooting: false,
    wmAltitude: '--',
    wmCoords: '--',
    wmAddress: '',
    wmTime: '',
    canvasWidth: 1080,
    canvasHeight: 1440
  },

  countdownTimer: null,
  clockTimer: null,

  onShow() {
    this.ensureCamera()
    this.refreshWmFields()
    this.clockTimer = setInterval(() => {
      this.setData({ wmTime: formatDateTime(new Date()) })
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
    const alt = formatAltitude(loc && loc.altitude, settings.altitudeUnit)
    const coords = loc
      ? formatCoords(loc.latitude, loc.longitude, settings.coordFormat)
      : { combined: '经纬度未知' }

    let wmAddress = ''
    const level = this.data.addressLevel
    if (level !== 'none' && address) {
      const fmt = level === 'detail' ? 'detail' : 'city_district'
      const shown = formatAddressDisplay(address, fmt)
      wmAddress = shown.primary || ''
    }

    this.setData({
      wmAltitude: `${alt.valueText} ${alt.unitLabel}`,
      wmCoords: coords.combined,
      wmAddress,
      wmTime: formatDateTime(new Date())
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
    this.setData({ flash: next, flashLabel: FLASH_LABEL[next] })
  },

  toggleDevice() {
    const next = this.data.devicePosition === 'back' ? 'front' : 'back'
    this.setData({
      devicePosition: next,
      deviceLabel: next === 'back' ? '后' : '前'
    })
  },

  cycleAspect() {
    const idx = ASPECT_CYCLE.indexOf(this.data.aspect)
    const next = ASPECT_CYCLE[(idx + 1) % ASPECT_CYCLE.length]
    this.setData({ aspect: next, aspectLabel: ASPECT_LABEL[next] })
  },

  cycleStyle() {
    const idx = STYLE_CYCLE.indexOf(this.data.styleId)
    const next = STYLE_CYCLE[(idx + 1) % STYLE_CYCLE.length]
    this.setData({ styleId: next, styleLabel: STYLE_LABEL[next] })
  },

  cycleAddressLevel() {
    const idx = ADDR_CYCLE.indexOf(this.data.addressLevel)
    const next = ADDR_CYCLE[(idx + 1) % ADDR_CYCLE.length]
    this.setData({
      addressLevel: next,
      addressLevelLabel: ADDR_LABEL[next]
    })
    this.refreshWmFields()
  },

  cycleTimer() {
    const idx = TIMER_CYCLE.indexOf(this.data.timerSec)
    const next = TIMER_CYCLE[(idx + 1) % TIMER_CYCLE.length]
    this.setData({
      timerSec: next,
      timerLabel: TIMER_LABEL[next]
    })
  },

  clearCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer)
      this.countdownTimer = null
    }
    this.setData({ countdown: 0 })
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
          .then((outPath) => this.saveToAlbum(outPath))
          .then(() => {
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

            const styleId = that.data.styleId
            const pad = Math.max(16, Math.floor(drawW * 0.04))
            const fontAlt = Math.max(28, Math.floor(drawW * 0.045))
            const fontLine = Math.max(18, Math.floor(drawW * 0.028))
            let textY = drawH - pad

            const lines = []
            if (styleId !== 'minimal') {
              lines.push({ text: '海拔高度', size: fontLine, bold: false })
            }
            lines.push({ text: that.data.wmAltitude, size: fontAlt, bold: true })
            lines.push({ text: that.data.wmCoords, size: fontLine, bold: false })
            if (that.data.wmAddress) {
              lines.push({ text: that.data.wmAddress, size: fontLine, bold: false })
            }
            lines.push({ text: that.data.wmTime, size: fontLine, bold: false })

            const blockH =
              lines.reduce((sum, l) => sum + l.size + 8, 0) + pad * 0.5
            if (styleId === 'card') {
              canvas.setFillStyle('rgba(0,0,0,0.35)')
              canvas.fillRect(
                pad * 0.5,
                drawH - blockH - pad * 0.5,
                drawW - pad,
                blockH
              )
            }

            for (let i = lines.length - 1; i >= 0; i--) {
              const line = lines[i]
              canvas.setFillStyle('#ffffff')
              canvas.setFontSize(line.size)
              canvas.setTextAlign('left')
              // 简易描边增强可读性
              canvas.setStrokeStyle('rgba(0,0,0,0.55)')
              canvas.setLineWidth(3)
              canvas.strokeText(line.text, pad, textY)
              canvas.fillText(line.text, pad, textY)
              textY -= line.size + 8
            }

            if (styleId === 'film') {
              canvas.setFillStyle('#111')
              canvas.fillRect(0, 0, drawW, Math.floor(drawH * 0.04))
              canvas.fillRect(
                0,
                drawH - Math.floor(drawH * 0.04),
                drawW,
                Math.floor(drawH * 0.04)
              )
            }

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

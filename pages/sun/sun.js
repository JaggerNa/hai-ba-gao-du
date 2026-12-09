const { buildSunSchedule, formatCountdown } = require('../../utils/sun')
const { formatClock } = require('../../utils/format')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

Page({
  data: {
    ready: false,
    message: '需要当前位置坐标才能推算今日日光时刻。',
    currentStatus: '',
    countdownText: '--',
    nextName: '',
    sunriseText: '--',
    sunsetText: '--',
    goldenMorning: '--',
    goldenEvening: '--',
    blueMorning: '--',
    blueEvening: '--',
    disclaimer: ''
  },

  timer: null,
  schedule: null,

  onShow() {
    this.tryBuild()
  },

  onHide() {
    this.clearTimer()
  },

  onUnload() {
    this.clearTimer()
  },

  clearTimer() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  },

  onNeedLocation() {
    ensureLocationAuth()
      .then(() => getLocationOnce())
      .then((loc) => {
        getApp().setLocation(loc)
        this.tryBuild()
      })
      .catch((err) => {
        wx.showToast({
          title: (err && err.message) || '定位失败',
          icon: 'none'
        })
      })
  },

  tryBuild() {
    const loc = getApp().globalData.location
    if (!loc) {
      this.setData({
        ready: false,
        message: '需要当前位置坐标才能推算今日日光时刻。'
      })
      return
    }
    const schedule = buildSunSchedule(loc.latitude, loc.longitude, new Date())
    if (!schedule.ok) {
      this.setData({ ready: false, message: schedule.message })
      return
    }
    this.schedule = schedule
    this.setData({
      ready: true,
      currentStatus: schedule.currentStatus,
      sunriseText: formatClock(schedule.sunrise),
      sunsetText: formatClock(schedule.sunset),
      goldenMorning: `${formatClock(schedule.goldenMorning.start)} – ${formatClock(schedule.goldenMorning.end)}`,
      goldenEvening: `${formatClock(schedule.goldenEvening.start)} – ${formatClock(schedule.goldenEvening.end)}`,
      blueMorning: `${formatClock(schedule.blueMorning.start)} – ${formatClock(schedule.blueMorning.end)}`,
      blueEvening: `${formatClock(schedule.blueEvening.start)} – ${formatClock(schedule.blueEvening.end)}`,
      disclaimer: schedule.disclaimer,
      nextName: schedule.next && schedule.next.name ? schedule.next.name : ''
    })
    this.tick()
    this.clearTimer()
    this.timer = setInterval(() => this.tick(), 1000)
  },

  tick() {
    if (!this.schedule || !this.schedule.ok) return
    // 每分钟可重建一次状态边界；倒计时每秒刷新
    const now = new Date()
    const rebuilt = buildSunSchedule(
      getApp().globalData.location.latitude,
      getApp().globalData.location.longitude,
      now
    )
    if (!rebuilt.ok) return
    this.schedule = rebuilt
    let countdown = '--'
    if (rebuilt.next && rebuilt.next.at) {
      countdown = formatCountdown(rebuilt.next.at.getTime() - now.getTime())
    } else {
      countdown = '—'
    }
    this.setData({
      currentStatus: rebuilt.currentStatus,
      countdownText: countdown,
      nextName: rebuilt.next && rebuilt.next.name ? rebuilt.next.name : ''
    })
  }
})

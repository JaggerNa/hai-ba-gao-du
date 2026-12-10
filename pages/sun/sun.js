const { buildSunSchedule } = require('../../utils/sun')
const {
  formatClock,
  formatSunDateLine,
  formatAddressDisplay,
  getStatusBarHeight
} = require('../../utils/format')
const { getSettings } = require('../../utils/settings')
const { ensureLocationAuth, getLocationOnce } = require('../../utils/location')

Page({
  data: {
    statusBarHeight: 20,
    ready: false,
    message: '需要当前位置坐标才能推算今日日光时刻。',
    dateLine: '',
    placeText: '',
    countdownText: '—',
    sunriseText: '--',
    sunsetText: '--',
    goldenMorning: '--',
    goldenEvening: '--',
    blueMorning: '--',
    blueEvening: '--'
  },

  timer: null,
  schedule: null,

  onLoad() {
    this.setData({ statusBarHeight: getStatusBarHeight() })
  },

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

  placeLine() {
    const app = getApp()
    const address = app.globalData.address
    if (!address) return ''
    const fmt = formatAddressDisplay(address, getSettings().addressFormat)
    return fmt.shortPlace || fmt.primary || ''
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
      dateLine: formatSunDateLine(new Date()),
      placeText: this.placeLine(),
      sunriseText: formatClock(schedule.sunrise),
      sunsetText: formatClock(schedule.sunset),
      goldenMorning: `${formatClock(schedule.goldenMorning.start)}–${formatClock(schedule.goldenMorning.end)}`,
      goldenEvening: `${formatClock(schedule.goldenEvening.start)}–${formatClock(schedule.goldenEvening.end)}`,
      blueMorning: `${formatClock(schedule.blueMorning.start)}–${formatClock(schedule.blueMorning.end)}`,
      blueEvening: `${formatClock(schedule.blueEvening.start)}–${formatClock(schedule.blueEvening.end)}`
    })
    this.tick()
    this.clearTimer()
    this.timer = setInterval(() => this.tick(), 1000)
  },

  tick() {
    if (!this.schedule || !this.schedule.ok) return
    const now = new Date()
    const loc = getApp().globalData.location
    if (!loc) return
    const rebuilt = buildSunSchedule(loc.latitude, loc.longitude, now)
    if (!rebuilt.ok) return
    this.schedule = rebuilt

    // 确认稿倒计时面向下一主要日光事件（日出/日落）
    const targets = [
      { at: rebuilt.sunrise, name: '日出' },
      { at: rebuilt.sunset, name: '日落' }
    ]
    let next = null
    for (let i = 0; i < targets.length; i++) {
      if (targets[i].at.getTime() > now.getTime()) {
        next = targets[i]
        break
      }
    }
    let countdown = '今日日出日落已结束'
    if (next) {
      countdown = `距${next.name}还有 ${formatCountdownHuman(next.at.getTime() - now.getTime())}`
    }

    this.setData({
      countdownText: countdown,
      dateLine: formatSunDateLine(now)
    })
  }
})

function formatCountdownHuman(ms) {
  if (ms == null || ms < 0) return '--'
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  if (h > 0) return `${h}小时${m}分`
  return `${m}分`
}

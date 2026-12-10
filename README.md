# 海拔高度（微信小程序 · 轻量对标 V1）

打开即可看**当前海拔（指南针环 + 橙色圆盘，无速度）、精度、经纬度、省市街道**；可选自有后端逆地理；含水印相机、专业指南针、日出日落/黄金蓝调（±30 分钟）、单位与格式设置。

界面按 Project 锁定确认稿：`确认-首页 / 相机 / 罗盘 / 日光 / 设置`，主色强调 `#F37423`，背景青绿→桃→奶油渐变。

**不做：** 界面主题商店、海拔趋势、异地地点搜索、经典自驾路线、用户数据云上传。

主体按 **个体户** 落地。设计依据见 Project 文档（功能清单 / 轻量实现方案 / OSM 说明），价格与规则不编造。

---

## 功能对照

| 编号 | 内容 | 实现要点 |
|------|------|----------|
| **F1** | 首页实时面板（无速度） | `wx.getLocation`（`altitude: true`）+ N/S 罗盘环圆盘 + 刷新定位 |
| **F2** | 水印相机全套 | `camera` + `createCameraContext.takePhoto` + canvas 合成 + `saveImageToPhotosAlbum` |
| **F4** | 坐标 DD/DMS、海拔 m/ft、地址格式 | 本地 `wx.setStorage` |
| **F6** | 黄金/蓝调 | 离线天文近似；日出/日落 **±30 分钟** |
| **F7** | 专业指南针 | `wx.onCompassChange`；展示 `verticalAccuracy`（Android 常为 0） |

官方 API 检索日：**2026-12-09**（见各页脚注释与下方链接）。

---

## 目录

```
├── app.js / app.json / app.wxss
├── pages/           # home · camera · compass · sun · settings
├── components/      # mini-compass
├── utils/           # location · compass · format · sun · address · settings
├── assets/          # tab 图标
├── backend/reverse-geocode/   # 自有逆地理 Node 服务（Nominatim 代理）
└── project.config.json
```

---

## 本地打开小程序

1. 安装[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入本仓库根目录；`appid` 先用 `touristappid`，上线前换成你的 AppID
3. 在微信公众平台配置：
   - 类目建议：工具 - 信息查询 / 天气（以提交时材料为准）
   - 开通 `getLocation`；`requiredPrivateInfos` 已含 `getLocation`
   - 《用户隐私保护指引》：位置、摄像头、相册、磁场传感器等按实际勾选
4. `permission.scope.userLocation.desc` 已写「用于显示当前海拔与位置」（≤30 字）

### 逆地理（可选）

```bash
cd backend/reverse-geocode && npm start
```

在小程序「设置」填写后端根 URL。开发阶段可在工具中关闭合法域名校验；正式版需配置 request 合法域名。

**V1：** 后端默认可指向公共 Nominatim，但仅适合**低流量 + 手点刷新 + 强缓存**。  
**生产：** 请自建 Nominatim，并设置环境变量 `NOMINATIM_BASE`（详见 `backend/reverse-geocode/README.md`）。

地址旁与设置页含 **© OpenStreetMap** / ODbL 署名。无小区级数据时 UI 降级到省/市/区/路。

---

## 权限与 API 引用（2026-12-09）

| 能力 | 文档 |
|------|------|
| 定位 | [wx.getLocation](https://developers.weixin.qq.com/miniprogram/dev/api/location/wx.getLocation.html) |
| 全局配置 / requiredPrivateInfos | [app.json](https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html) |
| 授权 | [authorize](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/authorize.html) |
| 相机组件 | [camera](https://developers.weixin.qq.com/miniprogram/dev/component/camera.html) |
| 拍照 | [createCameraContext](https://developers.weixin.qq.com/miniprogram/dev/api/media/camera/wx.createCameraContext.html) |
| 存相册 | [saveImageToPhotosAlbum](https://developers.weixin.qq.com/miniprogram/dev/api/media/image/wx.saveImageToPhotosAlbum.html) |
| 罗盘 | [onCompassChange](https://developers.weixin.qq.com/miniprogram/dev/api/device/compass/wx.onCompassChange.html) |
| 隐私 | [PrivacyAuthorize](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html) |

文案约定：海拔「仅供参考」；日光时段为近似；不写医疗/高反结论。

---

## 明确不做

速度展示、F3 主题、F5 海拔趋势、异地搜点、经典路线、默认采购腾讯/高德年费级授权、微信云开发用户数据上传。

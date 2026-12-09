# 逆地理自有后端（OSM / Nominatim）

供微信小程序「海拔高度」V1 使用：首页手点「刷新地址」时，经本服务转发，**禁止小程序直连** `nominatim.openstreetmap.org`。

## 能力

| 项 | 说明 |
|----|------|
| 接口 | `GET /api/reverse?lat=&lon=` |
| 健康检查 | `GET /health` |
| User-Agent / Referer | 环境变量可配；公共实例强制要求可识别 UA |
| 缓存 | 内存，默认约 30 分钟；坐标量化到小数点后 4 位 |
| 限流 | 进程内串行，默认间隔 ≥1100ms（对齐公共实例约 1 req/s 上限） |
| 署名 | 响应含 `attribution` / ODbL；小程序设置页与首页亦展示 |

政策摘要见项目文档（检索 2026-12-09）：

- [Nominatim Usage Policy](https://operations.osmfoundation.org/policies/nominatim/)
- [OSM Copyright / ODbL](https://www.openstreetmap.org/copyright)

## 本地启动

```bash
cd backend/reverse-geocode
npm start
# 默认 http://127.0.0.1:8787
```

开发者工具调试小程序时，在「设置」页把逆地理服务根地址填为你的可访问 URL（真机需 HTTPS 合法域名；开发阶段可在工具里关闭域名校验）。

## 环境变量

| 变量 | 默认 | 含义 |
|------|------|------|
| `PORT` | `8787` | 监听端口 |
| `NOMINATIM_BASE` | `https://nominatim.openstreetmap.org` | 上游；**生产请改为自建** |
| `NOMINATIM_UA` | 占位 UA | 换成可联系到你的应用标识 |
| `NOMINATIM_REFERER` | 本仓库 GitHub URL | 可改成你的站点 |
| `MIN_INTERVAL_MS` | `1100` | 上游最小间隔；自建可酌情降低 |
| `CACHE_TTL_MS` | `1800000` | 缓存 TTL |

## 生产必须自建

公共 Nominatim：

- 全应用合计约 **1 请求/秒**；
- **不鼓励**周期性/类批量自动逆地理；
- 政策可能变更，访问可能被收回。

流量起来或需要「打开即显示地址」时，将 `NOMINATIM_BASE` 指向**自建 Nominatim**（建议 Geofabrik 中国提取），本服务的缓存/UA/可切换 endpoint 逻辑可继续沿用。自建步骤白话见项目 `OpenStreetMap使用说明.md` §5。

## 与微信云开发

本项目 V1 **不要求**微信云开发，也不上传用户轨迹到云端。你可把本目录部署到任意自有 Node 主机 / 容器；若日后改用云函数，请保持同等 UA、缓存与限流纪律。

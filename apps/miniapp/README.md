# apps/miniapp — 窗鉴小程序前端

Taro 3 + React + TypeScript + Zustand + Sass。

## 运行

- `npm install`
- `npm run gen:api`
- `npm test`
- `npm run dev:weapp`（日常开发，watch 模式自动输出到 `dist/`）
- `npm run build:weapp`
- 微信开发者工具导入 `dist/`

## 当前范围

本目录实现 7A 基建与 intake 四屏：
- 首页
- 证据采集
- 拍摄取景
- 测量分析中

请求层默认指向 `http://localhost:4010` 的 Prism Mock。

## 7B 扩展

已补上以下页面与报告流：
- 随手上传
- 检测报告三态：`full` / `partial` / `unauthentic`
- 逐项证据
- 检测记录
- 补全检测

## 边缘态 / 弹层

29 个边缘态与弹层（登录、配额、质检打回、排队、超时、支付、限流等）在
`src/components/edge/`，是无独立路由的展示组件。

**预览方式**：首页底部有临时 `DEV · 边缘态预览目录` 按钮 → `pages/dev-catalog/index`，
按 C / D / E 三组列出全部 29 屏，点进去看全屏效果。

> ⚠️ 首页 DEV 按钮（`home/index.tsx` 的 `home__dev-entry`）与 `pages/dev-catalog/`
> 仅供开发期可视化验收，**上线前删除**（含 `app.config.ts` 里的注册）。

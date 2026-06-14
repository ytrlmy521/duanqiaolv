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

请求层默认指向 `http://10.0.63.34:8880`（开发机局域网 IP）的**真实 Java 后端**（Layer 2）。
切换基址用构建期环境变量 `TARO_APP_API_BASE`（见 `config/index.js`）；
若只想对 Prism Mock 开发，设 `TARO_APP_API_BASE=http://10.0.63.34:4010` 并在 `contracts` 跑 `npm run mock`。

真机调试三件事：① 微信开发者工具勾「不校验合法域名」；② 开发机防火墙放行端口入站
（Windows 首次监听会弹授权，选「专用网络」允许）；③ 手机与开发机须同一局域网网段。

## 本地真栈一键起栈（Layer 2 端到端联调）

仓库根 `start-local.ps1` 一键拉起 CV + 后端（密钥从根 `.env.local` 注入，远程 PG/Redis 自动连）：

```powershell
.\start-local.ps1                 # 起 CV(:8000) + 后端(:8880)，各开独立窗口
.\start-local.ps1 -Services all   # 再加前端 build:weapp（注入 TARO_APP_API_BASE）
.\start-local.ps1 -Services frontend -ApiBase http://10.0.63.34:8880   # 只构建前端
```

依赖顺序由脚本处理：CV 先起 → 后端连本地 CV（`CV_BASE_URL` 自动覆盖为 `http://localhost:8000`）+ 远程 PG/Redis + worker 默认开。
真出分依赖 `.env.local` 配齐 `OSS_*` / `VLM_*` 密钥，缺则状态机停在 MEASURING。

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

## 接线架构（真实流程触发）

弹层与页面已接入真实业务流程，核心机制：

- **全局弹窗栈** `src/store/overlayStore.ts` + 根级 `src/components/OverlayHost`：
  任意处 `useOverlayStore.getState().open(kind, props?)` 即可弹层；`OverlayHost` 按
  `src/components/overlayRegistry.tsx` 的 `kind → 组件` 适配表渲染栈顶，并提供统一的
  浮动关闭角标（无自闭出口的弹层靠它关闭；`dismissible:false` 隐藏）。
- **错误码 → 弹窗映射** `src/api/http.ts`：401/402/429/5xx 等可无上下文处理的错误由
  拦截器自动弹窗后仍 `throw`；`QUALITY_REJECTED`/`MIN_EVIDENCE_UNMET` 等需页面上下文的
  错误仅 `throw`，由页面按业务处理。
- **取图上传管线** `src/services/imagePipeline.ts`：`uploadCredential → OSS → (detectSlot
  若 slot 未知) → registerImage → L1 质检(quality-check) → 写入 store`。L1 质检非阻塞，
  `passed:false` 只在拍摄页提示、不打断；L2 提交硬打回才弹 `QualityReject`。

> `dev-catalog` 仍保留自己的本地工厂表，与 `overlayRegistry` 有意并存（避免把 dev 预览
> 打进生产弹层路径），上线前随 DEV 入口一并删除。

> ⚠️ 首页 DEV 按钮（`home/index.tsx` 的 `home__dev-entry`）与 `pages/dev-catalog/`
> 仅供开发期可视化验收，**上线前删除**（含 `app.config.ts` 里的注册）。

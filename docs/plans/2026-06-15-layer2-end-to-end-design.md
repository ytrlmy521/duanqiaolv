# Layer 2 端到端打通设计文档（前端↔真后端↔真 OSS/VLM）

> 日期: 2026-06-15 | 能力域: 前端切真后端 + 计划 8 外部依赖落地 + 微信登录/我的 Tab | 状态: 已决策, 待拆实现计划
> 真值源: `contracts/openapi.yaml`, `services/api/src/main/resources/application*.yml`, `docs/superpowers/plans/2026-06-13-external-deps-track.md`, `apps/miniapp/src/*`

## 1. 背景与目标

前端 10 屏 + 29 弹窗已实现并接线（计划 7C），但仍对 Prism mock 开发。本设计把整条链路从 mock 切到**真实数据、端到端可跑**：前端 → 本地真实 Java 后端（`:8880`，连远程 Postgres+Redis）→ 真实阿里云 OSS 直传 + 真实 Gemini VLM 评分 + CV 测量。并补齐缺失的微信登录与「我的」账户入口。

## 2. 已确认决策

1. 打通深度：**Layer 2** —— 端到端全真，拍照评测能产出真报告（不止连真后端，OSS+VLM 也真）。
2. 登录形态：**微信一键登录（wx.login）**，独立登录页。
3. 登录门槛：**可选绑定 · 匿名优先**（合 PRD「免登录设备态 → 登录绑定迁移」）。
4. 账户入口：**新增「我的」Tab 页**；同时删除首页临时 DEV 按钮与 dev-catalog 生产路由。
5. 外部凭证：OSS（bucket+RAM 密钥）、VLM（Gemini 代理 api-key）、远程 Postgres+Redis、CV 服务——**均已备齐**。
6. 边界：微信登录的**后端校验**与**微信支付资金链路**仍为 mock（ADR 划为二期）；本轮登录走真端点、真建用户、真迁移，支付只接下单 + mock 支付参数。

## 3. 诚实边界

Layer 2 后变为真实、落库：设备态身份、配额/次数、历史、重命名/删除、分享、计费状态、评测状态机、微信登录→真建用户→设备态数据真迁移、29 弹窗由真实响应触发。
**核心评测真链路**（图片真入 OSS + VLM 真出分）也打通——这是 Layer 2 相对 Layer 1 的关键增量。
仍 mock：微信登录的服务端 wechat code 校验、微信支付资金。

## 4. 后端（执行计划 8 + 配置）

直接复用 `docs/superpowers/plans/2026-06-13-external-deps-track.md`（4 Task）：
1. OSS PostObject 直传：`AliyunOssPostPolicyService`（HMAC-SHA1 Policy，纯标准库）替换 `MockOssStsService`。
2. `GeminiVlmClient` 超时 + Spring Retry（3 次指数退避）。
3. Redis Streams `XREADGROUP + XACK`（at-least-once）。
4. Testcontainers Redis 集成测试（限流 + 队列）。

**配置（环境变量注入，不写死入库）**：`oss.endpoint/bucket/access-key-id/access-key-secret`、`VLM_API_KEY/VLM_BASE_URL/VLM_MODEL`、`DB_URL`/`REDIS_HOST`（远程默认）、`CV_BASE_URL=http://localhost:8000`、`app.worker.enabled=true`。汇总进 `start-local.ps1` 一键起栈。

**真出分依赖链**：`submit → Redis 队列 → Worker 消费 → CV 测量 + VLM 评分 → 聚合 → 报告`。Worker 必开、CV 必连、VLM key 必配，缺一环状态机停在 MEASURING。

## 5. 前端连接 + 契约对齐

- `BASE_URL` 默认 → 开发机 `:8880`（沿用已有 `TARO_APP_API_BASE` env 机制，把 4010 换 8880）。
- **UploadCredential 漂移修复（必做）**：契约早已是 PostObject（`object_key/host/oss_access_key_id/policy/signature/expires_at/max_size_bytes/allowed_content_types`），前端类型与 `uploadToOss` 仍用旧 `upload_url`，一接真后端即断。改为 `multipart/form-data` POST 到 `host`，表单字段 `key / OSSAccessKeyId / policy / Signature / Content-Type / file`；`imagePipeline` 同步调整。
- **静默续期**：`authStore` 增 `refreshToken`；`http.ts` 遇 `401 TOKEN_EXPIRED` → 调 `/auth/refresh` 换新 token 重放一次，失败再弹 `LoginSheet`。

## 6. 微信登录 + 「我的」Tab + DEV 清理

- `adapters/auth.ts`：`Taro.login()` 取 code。
- `pages/login`：微信授权按钮 + 协议勾选 → `authApi.login({channel:'wechat', wechat_code:code})` → `TokenPair{access_token, refresh_token, subject_type, migrated}` → `setSession` 存双 token。调用时带设备态 token，后端自动迁移；`migrated:true` → `DataMigration`/「已同步」后返回。点活 `LoginSheet.onWechatLogin`、`DataMigration`。
- `pages/profile`（「我的」Tab，TabBar 增第 4 项）：登录态/账号、剩余次数与配额（`/quota`）、购买次数包（→`PurchasePackage`→`requestWechatPayment`→`PaymentResult`，**支付资金 mock**）、设置（免责声明/隐私/删除全部）。
- `app.config.ts` 注册 `pages/login` + `pages/profile`；删首页 `home__dev-entry` 与 `pages/dev-catalog/index` 生产路由（页面文件可留作内部预览）。

## 7. 验证策略

- **前端 Jest**：mock 覆盖 UploadCredential PostObject 映射、auth 登录适配器、静默续期、登录页/我的页接线，保持全绿。
- **后端 mvn + Testcontainers**：计划 8 自带。
- **端到端冒烟（真栈，手动，Jest 测不了真 OSS/VLM）**。

**起栈顺序**：① 远程 PG+Redis（就绪）② CV `:8000` ③ 后端 `:8880`（注入 OSS/VLM env + CV_BASE_URL + worker.enabled）④ 前端 `TARO_APP_API_BASE=http://10.0.63.34:8880 npm run build:weapp` + 开发者工具「不校验合法域名」+ 防火墙放行 8880。

**冒烟清单**：匿名 token 落库 → 拍照走真 OSS 直传 → submit → Worker 消费 → CV+VLM → 真报告渲染 → 微信登录 + 历史迁移 → 真 402 配额弹层 → 历史/重命名/删除/分享走真数据。

## 8. MVP 边界（明确延后）

- 微信登录服务端 code 校验、微信支付资金链路：二期（ADR）。
- 「我的」购买只到下单 + mock 支付参数。
- dev-catalog 页面文件保留但不进生产路由。

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目性质（先读这一段）

这是「**窗鉴**」——一款面向消费者的**系统窗（铝合金门窗）AI 自动评分小程序**——的 monorepo。当前处于**MVP 骨架已落地阶段**：契约（`contracts/`）、CV 服务（`services/cv/`）、后端骨架（`services/api/`）、前端全屏（`apps/miniapp/`）均已 scaffold 并通过各轨测试。

产品要做的事:用户拍/传门窗照片,系统对拼角、喷涂、五金、密封等 **9 个工艺维度**做毫米级量化测量与评分,给出可复现、可追溯、可信赖的报告。评分链路用 VLM(Gemini,多轮核验)+ 确定性 CV 测量。

## 文档地图（每份文档是某一方面的唯一真相源）

修改前先认清改的是哪一层,不要在错误的文档里加内容:

| 文档 | 是什么的真相源 | 何时读 |
|---|---|---|
| `README.md` | Claude Design 的 UI 交接说明 | 实现 UI 前必读 |
| `untitled/project/窗鉴 UI Design.html` + `wj-*.jsx` | **UI 设计稿**(React/JSX 原型,10 屏) | 还原前端时 |
| `窗鉴-PRD-功能需求文档.md` | **功能需求**(v0.2,含接口契约/数据模型/状态机/错误码/Prompt Pack 附录 D) | 任何功能/接口问题 |
| `系统窗AI自动评分系统-技术方案.md` | **算法逻辑**(评分维度、三角验证、多轮核验、聚合硬降级、数据 schema) | 评测引擎/CV/Prompt 相关 |
| `docs/技术栈决策记录.md`(ADR) | **技术栈/版本/契约规则**——框架、版本、契约约定一律以此为准 | 任何技术选型问题 |
| `docs/superpowers/specs/*` | MVP 后端接入缺口评审 | 了解为什么有某些边界状态 |
| `docs/superpowers/plans/*` | 实现计划(任务级,TDD) | 执行实现时 |
| `rules/*` | 各轨编码规范/文档模板/Review 清单(见下「开发规范」) | 写代码前 |

> 关键:`PRD` 管「做什么」,`技术方案` 管「怎么评分」,`ADR` 管「用什么技术」。三者不要互相串味。

## 架构与硬约束（big picture）

**核心铁律(贯穿产品与代码):绝不评测证据中看不到的东西。** 任何维度若图中无可观测证据 → 弃权,不计入总分,不凭先验猜测。聚合、报告、配额、Prompt 的实现都必须尊重这条。

**当前已落地形态:**
- **单仓 monorepo**,四块:`contracts/`(契约) · `apps/miniapp/`(前端) · `services/api/`(后端) · `services/cv/`(算法)。
- **契约先行**:`contracts/openapi.yaml` 是前端↔后端的唯一真相源,`contracts/cv-service.yaml` 是后端↔算法的接缝。**任何接口变更必须先改 `contracts/`,同一改动里带三轨适配**,否则会漂移。
- **三轨并行**靠契约 + Mock 解耦:前端对 Mock 开发、后端按 OpenAPI 实现、算法按 CV 契约实现。
- **异步评测 + 轮询**:提交评测返回 `assessment_id`,客户端轮询 `GET /assessments/{id}/status` 拿进度与报告(不用推送)。后端是有状态核心(任务状态机/事务/配额/VLM 编排都在 Java),Python 只做无状态 CV 算力。
- **免登录设备态 → 登录绑定迁移**:未登录用 `device_user_id` 试用,登录后数据幂等迁移到账号。

**决定好的技术栈(详见 ADR,勿在计划里另立):**
- 前端:Taro 3.x + React 18 + TypeScript + Zustand + Sass,MVP 仅微信小程序(接口仍按多端通用 REST 设计)。
- 后端:Java 17 + Spring Boot 3.3.x + Maven + PostgreSQL(jsonb) + MyBatis-Plus + Flyway + Redis(配额预占/限流)+ Redis Streams(队列)+ 阿里云 OSS + Gemini 经代理中转。
- 算法:Python 3.13 + uv + FastAPI + OpenCV。
- 契约:OpenAPI **3.0**(注意不是 3.1)+ Spectral(lint)+ Prism(mock)+ Vitest,Node 22 / npm。

## 工作流与计划状态

工作流:`brainstorming` → `writing-plans` → 执行(`subagent-driven-development` 或 `executing-plans`)。计划**临执行前才写**,不一次性写完全部,避免下游过时。

**计划状态（截至 2026-06-14）：**

| 计划 | 文件 | 状态 |
|---|---|---|
| 1. 共享前置轨 | `docs/superpowers/plans/2026-06-12-shared-foundation-track.md` | ✅ 完成并验收 |
| 2. CV 服务轨 | `docs/superpowers/plans/2026-06-12-cv-service-track.md` | ✅ 完成（27/27 pytest） |
| 3. 后端骨架轨 | `docs/superpowers/plans/2026-06-12-backend-skeleton-track.md` | ✅ 完成（需 JDK 17 运行测试）|
| 7A. 前端基建轨 | `docs/superpowers/plans/2026-06-12-frontend-7a-intake-track.md` | ✅ 完成（24/24 Jest） |
| 7B. 前端报告轨 | `docs/superpowers/plans/2026-06-12-frontend-7b-report-track.md` | ✅ 完成（含三态报告） |
| 4. 评测引擎轨 | `docs/superpowers/plans/2026-06-13-assessment-engine-track.md` | ✅ 完成并提交（`953c174`） |
| 5. 补全增量重算轨 | `docs/superpowers/plans/2026-06-13-completion-recompute-track.md` | ✅ 已提交（`7ecb06a`，28 tests） |
| 6. 计费支付+防刷轨 | `docs/superpowers/plans/2026-06-13-billing-rate-limiting-track.md` | ✅ 已提交并推送（`c761ad8`） |
| 5A. 历史管理+分享轨 | `docs/superpowers/plans/2026-06-13-history-share-track.md` | ✅ 已提交（`ae2a249`） |
| 7C. 前端接线轨 | `docs/superpowers/plans/2026-06-14-frontend-wiring-track.md` | ✅ 已合入 main（`ae518c6`，22 suites/77 Jest） |
| 8. 外部依赖落地轨 | `docs/superpowers/plans/2026-06-13-external-deps-track.md` | ✅ 已完成（OSS PostObject 签名 / VLM 重试 / Redis XREADGROUP+XACK / Testcontainers；`89b0b51` 修复 @Primary 冲突，后端 26 tests 绿）|
| L2. Layer 2 前端打通轨 | `docs/superpowers/plans/2026-06-15-layer2-frontend-track.md` | ✅ Task 1–6 完成（切真后端 :8880 / PostObject 直传 / refresh 续期 / 微信登录页 / 我的 Tab / 删 DEV，94 Jest 绿）|
| P0/P1 前端主流程收口轨 | `docs/superpowers/plans/2026-06-15-p0p1-frontend-flow-track.md` | ✅ 当前分支已完成（首页最近检测 / 随手上传 / 采集槽位删改 / 测量排队态 / 补拍新解锁提示） |
| P0/P1 计费边缘态收口轨 | `docs/superpowers/plans/2026-06-15-p0p1-billing-edge-track.md` | ✅ 当前分支已完成（购买次数包 / mock 支付回调 / 钱包流水 / 配额刷新 / 若干边缘弹层入口） |
| P0/P1 后端图位/质检语义收口轨 | `docs/superpowers/plans/2026-06-15-p0p1-backend-quality-slot-track.md` | ✅ 当前分支已完成（UNKNOWN 不入 filled slots / `QUALITY_PENDING` 与 `QUALITY_REJECTED` 分离 / 422 质量打回响应契约化） |

**下一步：** 在当前分支做真栈端到端冒烟（Layer 2 Task 7 + P0/P1 接线联调）。遗留 MVP gap：`MultiPickBest`、手机号验证码 UI；二期：微信登录服务端校验、真实微信支付资金链路。

## 命令（各子项目）

各子项目独立构建，IDE 各开各的子目录，不在仓根打开。

```bash
# 契约轨
cd contracts && npm install && npm run lint && npm test && npm run mock

# CV 服务（Python 3.13 / uv）
cd services/cv && uv sync && uv run pytest -v && uv run uvicorn app.main:app --port 8000

# 前端（Taro / Node 22）
cd apps/miniapp && npm install && npm test
cd apps/miniapp && npm run dev:weapp
# 开发时常驻 watch；微信开发者工具导入 apps/miniapp/dist 看实时编译结果
cd apps/miniapp && npm run build:weapp
# 需要一次性完整构建时再跑 build
# 真机调试：API 基址默认开发机局域网 IP（TARO_APP_API_BASE 可覆盖），需 Prism --host 0.0.0.0
# + 开发者工具「不校验合法域名」+ 防火墙放行 4010；详见 apps/miniapp/README.md

# 后端（需 JDK 17 + Maven 3.9+）
cd services/api && mvn test && mvn spring-boot:run "-Dspring-boot.run.profiles=local"
# 关键环境变量: DB_URL DB_USER DB_PASSWORD REDIS_HOST REDIS_PORT JWT_SECRET OSS_* VLM_*

# 本地一键起栈（CV+后端，密钥从 .env.local 注入；远程 PG/Redis 自动连）
.\start-local.ps1                # 起 CV(:8000)+后端(:8880)；-Services all 追加前端 build
```

## 开发规范（强制 · 按轨对应）

写任何一轨的代码前,**先读该轨的编码规范与文档模板**;写完用对应 Review 清单自查。`rules/` 是规则唯一真相源,勿在别处复制规则正文。

| 轨 | 编码规范 | 文档注释模板 | Review 清单 |
|---|---|---|---|
| 后端 Java（`services/api/`） | `rules/coding-standards.md` | `rules/javadoc-template.md` | `rules/review-checklist.md` |
| 算法 Python（`services/cv/`） | `rules/python-coding-standards.md` | `rules/python-docstring-template.md` | `rules/python-review-checklist.md` |
| 前端 Taro（`apps/miniapp/`） | `rules/taro-coding-standards.md` | `rules/taro-tsdoc-template.md` | `rules/taro-review-checklist.md` |

三栈共同硬约束:分层职责、中文日志/注释、文档注释含「执行步骤≥3」、`❌ 禁止事项`、核心铁律(证据不足即弃权,不臆造)。

## 约定

- 提交信息:Conventional Commits(`feat/fix/chore/docs/test/refactor`)。
- 契约字段 `snake_case`;时间 ISO-8601 UTC;金额「分」(integer);URL `/v1` 前缀;鉴权 Bearer Token(内含 `subject_type` = device|user)。
- 还原 UI 时:按 `README.md` 要求**像素级还原设计稿、不照搬原型内部结构**;原型中 Web-only CSS(如 `backdropFilter`)在小程序需降级实现。

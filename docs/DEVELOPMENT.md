# 窗鉴 monorepo 开发导航

## Monorepo 结构

| 子项目 | 路径 | 技术栈 | IDE 设置 |
|---|---|---|---|
| **契约**（唯一真相源） | `contracts/` | OpenAPI 3.0 + Spectral + Prism + Vitest | VSCode 开 `contracts/` |
| **前端** | `apps/miniapp/` | Taro 3.x + React 18 + TypeScript + Zustand | VSCode 开 `apps/miniapp/` |
| **后端主干** | `services/api/` | Spring Boot 3.3.x + Java 17 + PostgreSQL | IntelliJ 开 `services/api/` |
| **算法** | `services/cv/` | FastAPI + Python 3.13 + OpenCV | PyCharm/VSCode 开 `services/cv/` |

## 核心铁律

1. **契约先行**：任何接口变更，先改 `contracts/openapi.yaml` 或 `contracts/cv-service.yaml`，同一 PR 带三轨适配
2. **构建隔离**：各子项目独立构建；Maven 只认 `services/api/`，Taro 只认 `apps/miniapp/`，Python 只认 `services/cv/`
3. **IDE 分离**：各开各的子目录，不要在仓根打开，避免噪音和构建冲突

## 当前阶段状态

**2026-06-15 更新：** MVP 各轨落地；外部依赖生产化、Layer 2 前后端打通、P0/P1 主流程接线与质量门控语义收口已在当前分支完成。

| 产出 | 位置 | 状态 |
|---|---|---|
| 需求文档 | `窗鉴-PRD-功能需求文档.md` | ✅ v0.2 完成 |
| 算法逻辑 | `系统窗AI自动评分系统-技术方案.md` | ✅ 完成 |
| **技术栈决策**（ADR） | `docs/技术栈决策记录.md` | ✅ v1.0 生效 |
| **编码规范** | `rules/` | ✅ 三轨各 3 个文件 |
| **契约 + Mock** | `contracts/` | ✅ Lint 0 error，5 tests passed |
| **CV 服务** | `services/cv/` | ✅ 27/27 pytest passed |
| **后端** | `services/api/` | ✅ 26 tests passed（需 JDK 17）|
| **前端全屏** | `apps/miniapp/` | ✅ 10+ 屏 + 29 弹窗，94 Jest passed |
| **评测引擎** | `services/api/` | ✅ 已提交（`953c174`） |
| **计费/限流** | `services/api/` | ✅ 已提交并推送（`c761ad8`） |
| **补全重算** | `services/api/` | ✅ 已提交（`7ecb06a`） |
| **历史管理/分享** | `services/api/` | ✅ 已提交（`ae2a249`） |
| **前端接线** | `apps/miniapp/` | ✅ 已合入 main（`ae518c6`） |
| **外部依赖生产化** | `services/api/` | ✅ OSS PostObject / VLM 重试 / Redis XREADGROUP（`89b0b51` 修 @Primary 冲突）|
| **Layer 2 前后端打通** | `apps/miniapp/` | ✅ 切真后端 :8880 / PostObject 直传 / 微信登录 / 我的 Tab，Task 7 真栈冒烟待手动 |
| **P0/P1 前端主流程收口** | `apps/miniapp/` | ✅ 当前分支完成（首页最近检测 / 随手上传 / 采集删改 / 排队态 / 补拍新解锁提示） |
| **P0/P1 计费边缘态收口** | `apps/miniapp/` | ✅ 当前分支完成（购买次数包 / mock 支付回调 / 钱包流水 / 配额刷新） |
| **P0/P1 后端图位/质检语义收口** | `services/api/` | ✅ 当前分支完成（`QUALITY_PENDING`、`QUALITY_PASSED`、`QUALITY_REJECTED` 语义对齐；422 质量打回响应契约化） |

## 技术栈锁定

所有框架版本、依赖、契约约定见 **`docs/技术栈决策记录.md`**（唯一真相源）。任何异议必须更新 ADR 后再实施。

## 实现计划

8 份计划在 `docs/superpowers/plans/` 下，按任务级 TDD 编写：

| # | 计划 | 文件 | 先决条件 |
|---|---|---|---|
| 1 | 共享前置轨（契约+Mock+骨架） | `2026-06-12-shared-foundation-track.md` | — |
| 2 | CV 服务轨（Python FastAPI） | `2026-06-12-cv-service-track.md` | 计划 1 ✓ |
| 3 | 后端骨架轨（Java Spring Boot） | `2026-06-12-backend-skeleton-track.md` | 计划 1 ✓ |
| 4 | 评测引擎轨（真实 VLM + CV + 三态报告） | `2026-06-13-assessment-engine-track.md` | 计划 2/3 ✓ |
| 5 | 补全增量重算轨 | `2026-06-13-completion-recompute-track.md` | 计划 4 ✓ |
| 5A | 历史管理 + 报告分享轨 | `2026-06-13-history-share-track.md` | 计划 5 ✓ |
| 6 | 计费支付 + 防刷限流轨 | `2026-06-13-billing-rate-limiting-track.md` | 计划 3 ✓ |
| 8 | 外部依赖落地轨 | `2026-06-13-external-deps-track.md` | 计划 5A ✓ |
| 7A | 前端基建 + 4 屏（Taro） | `2026-06-12-frontend-7a-intake-track.md` | 计划 1 ✓ |
| 7B | 前端报告 + 6 屏（Taro） | `2026-06-12-frontend-7b-report-track.md` | 计划 7A ✓ |
| 7C | 前端接线（弹窗/错误映射/取图管线） | `2026-06-14-frontend-wiring-track.md` | 计划 7B ✓ |
| L2 | Layer 2 前端打通（切真后端/微信登录/我的 Tab） | `2026-06-15-layer2-frontend-track.md` | 计划 8 ✓ |
| P0/P1-FE | P0/P1 前端主流程收口 | `2026-06-15-p0p1-frontend-flow-track.md` | L2 ✓ |
| P0/P1-Billing | P0/P1 计费边缘态收口 | `2026-06-15-p0p1-billing-edge-track.md` | 计划 6 / L2 ✓ |
| P0/P1-BE | P0/P1 后端图位/质检语义收口 | `2026-06-15-p0p1-backend-quality-slot-track.md` | 计划 3 / 4 / 8 ✓ |

已走通关键路径：**计划 1 →（2 / 3 / 7A 并行）→ 7B → 4 → 5 → 5A / 6 → 7C → 8 / L2 → P0/P1 收口**。
下一步：L2 Task 7 + P0/P1 收口后的端到端真栈冒烟（手动起栈：`.\start-local.ps1 -Services all`）。

## 编码规范

三轨各有独立的规范文档，位置 `rules/`：

- **Java 后端**：`rules/coding-standards.md` + `rules/javadoc-template.md` + `rules/review-checklist.md`
- **Python 算法**：`rules/python-coding-standards.md` + `rules/python-docstring-template.md` + `rules/python-review-checklist.md`
- **Taro 前端**：`rules/taro-coding-standards.md` + `rules/taro-tsdoc-template.md` + `rules/taro-review-checklist.md`

**写代码前必读对应轨的编码规范。**

## 契约轨命令

```bash
cd contracts
npm install        # 装 spectral/prism/vitest
npm run lint       # 校验 openapi.yaml + cv-service.yaml
npm test           # 契约测试（example↔schema 一致性）
npm run mock       # 起 Mock Server（http://localhost:4010）
```

## 各子项目命令

```bash
# 契约
cd contracts && npm install && npm run lint && npm test && npm run mock

# 算法 CV（Python 3.13 / uv）
cd services/cv && uv sync && uv run pytest -v
cd services/cv && uv run uvicorn app.main:app --port 8000

# 前端（Node 22 / npm）
cd apps/miniapp && npm install && npm test
cd apps/miniapp && npm run dev:weapp        # 开发期 watch，持续输出到 dist/
cd apps/miniapp && npm run build:weapp        # 生成可导入的小程序产物到 dist/
# 微信开发者工具导入 apps/miniapp/dist

# 后端（需 JDK 17 + Maven 3.9+）
cd services/api && mvn test
cd services/api && mvn spring-boot:run "-Dspring-boot.run.profiles=local"
# 环境变量：DB_URL DB_USER DB_PASSWORD REDIS_HOST REDIS_PORT JWT_SECRET
```

`local` profile 默认监听 `8880` 端口；也可直接执行仓根 `.\start-local.ps1` 自动载入 `.env.local` 后启动。

# 窗鉴 — 系统窗 AI 自动评分小程序

**当前阶段：** MVP 全链路已落地；当前分支继续完成 P0/P1 主流程接线与质量门控收口，待端到端真栈冒烟

---

## 项目概览

「窗鉴」是一款面向消费者的**系统窗（铝合金门窗）AI 自动评分小程序**。用户拍照或上传门窗照片，系统使用 **VLM（Gemini）+ 确定性 CV** 对拼角、喷涂、五金、密封等 **9 个工艺维度** 做毫米级量化测量与评分，给出可复现、可追溯、可信赖的报告。

**核心原则（铁律）：** 绝不评测证据中看不到的东西。图中无可观测证据 → 弃权，不计入总分，不凭先验猜测。

---

## 文档速查表

| 文档 | 用途 | 何时读 |
|---|---|---|
| `CLAUDE.md` | 项目工作流、架构、规范指向 | **第一份读这个** |
| `窗鉴-PRD-功能需求文档.md` | 功能需求(v0.2)、接口契约、数据模型、状态机、错误码 | 做任何功能时 |
| `系统窗AI自动评分系统-技术方案.md` | 算法逻辑、评分维度、三角验证、多轮核验、聚合规则 | 做评测引擎/CV 时 |
| `docs/技术栈决策记录.md` | 技术栈版本锁定（唯一真相源） | 选技术时 |
| `docs/DEVELOPMENT.md` | monorepo 导航、各子项目怎么打开、铁律 | IDE 设置前必读 |
| `docs/superpowers/plans/` | 任务级实现计划(TDD)，含完整代码 | 执行实现时 |
| `rules/` | 编码规范 + 文档模板 + Review 清单（按轨） | 写代码前 |

**关键约束：** `PRD` 管"做什么"，`技术方案` 管"怎么评分"，`ADR` 管"用什么技术"。三者不要串味。

---

## 快速上手

### 第一次打开这个项目？

1. **读** `CLAUDE.md` → 理解项目形态、工作流、核心原则
2. **读** `docs/DEVELOPMENT.md` → 知道 monorepo 结构、IDE 怎么设置
3. **如果要实现代码** → 找对应的 `docs/superpowers/plans/` 计划，按 TDD 步骤来

### 当前在做什么？

- 已完成：计划 1–8 全部 + 7A/7B/7C/5A + Layer 2 前端打通（切真后端 / OSS PostObject 直传 / 微信登录 / 我的 Tab）
- 当前分支新增完成：P0/P1 前端主流程收口、计费边缘态接线、后端图位/质检语义收口
- 待办：Layer 2 Task 7 与 P0/P1 收口后的端到端真栈冒烟（手动起栈 `.\start-local.ps1 -Services all`）

### 代码怎么跑？

```bash
# 契约
cd contracts
npm install && npm run lint && npm test && npm run mock

# CV 服务
cd services/cv
uv sync && uv run pytest -v
uv run uvicorn app.main:app --port 8000

# 小程序前端
cd apps/miniapp
npm install && npm test
npm run dev:weapp
# 日常开发用 watch，微信开发者工具持续查看 dist/ 变化
npm run build:weapp
# 然后在微信开发者工具导入 apps/miniapp/dist

# 后端 API
cd services/api
mvn test
mvn spring-boot:run "-Dspring-boot.run.profiles=local"
```

### 一键本地启动

1. 复制根目录 `.env.local.example` 为 `.env.local`
2. 填入真实 `DB / Redis / OSS / VLM` 配置
3. 执行 `.\start-local.ps1`

这个脚本会先把 `.env.local` 里的变量载入当前 PowerShell 进程，再启动 `services/api` 的 `local` profile。

后端要求 `JDK 17` 与 `Maven 3.9+`；`local` profile 默认跑在 `8880` 端口；关键环境变量见 `CLAUDE.md`。

---

## 技术栈（快查）

| 轨 | 框架 | 主要库 |
|---|---|---|
| 前端 | Taro 3.x | React 18, TypeScript, Zustand, Sass |
| 后端 | Spring Boot 3.3.x | Java 17, PostgreSQL, MyBatis-Plus, Redis |
| 算法 | FastAPI | Python 3.13, OpenCV, Pydantic |
| 契约 | OpenAPI 3.0 | Spectral, Prism, Vitest |

完整决策见 `docs/技术栈决策记录.md`。

---

## 协作流程

1. **设计/需求对齐** → `brainstorming` 技能
2. **写实现计划** → `writing-plans` 技能（存 `docs/superpowers/plans/`）
3. **执行计划** → `subagent-driven-development` 或 `executing-plans`
4. **代码 Review** → 按轨选对应的 `rules/*-review-checklist.md`

---

## 设计文件位置

UI 设计稿（HTML/CSS/JS 原型）在 `untitled/project/窗鉴 UI Design.html`。

从设计到代码的流程见 `DESIGN_HANDOFF.md`。

---

## 获得帮助

- **这个项目怎么用？** → 读 `CLAUDE.md`
- **怎么写代码/Review？** → 读 `rules/` 的对应规范
- **某个功能怎么实现？** → 查 `窗鉴-PRD-功能需求文档.md`
- **某个决策为什么这样？** → 查 `docs/技术栈决策记录.md` 或 `docs/superpowers/plans/`

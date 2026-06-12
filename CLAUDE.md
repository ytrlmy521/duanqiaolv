# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目性质（先读这一段）

这是「**窗鉴**」——一款面向消费者的**系统窗（铝合金门窗）AI 自动评分小程序**——的需求与计划仓库。当前处于**实现前阶段**:仓库里**还没有任何业务代码**,只有设计稿、需求文档、技术方案、技术栈决策和实现计划。代码(monorepo 三轨)是已规划但尚未 scaffold 的状态(见计划 1)。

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

**规划好的形态(尚未落地):**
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

## 工作流（本仓库用 superpowers 技能链推进）

`brainstorming`(对齐需求/决策)→ `writing-plans`(出任务级 TDD 计划,存 `docs/superpowers/plans/`)→ 执行(`subagent-driven-development` 或 `executing-plans`)。计划**临执行前才写**,不一次性写完全部,避免下游计划过时。

实现路线(计划状态):**计划 1 = 共享前置轨(契约+Mock+骨架)已写、未执行**;计划 2–7(CV 服务 / 后端骨架 / 评测引擎 / 报告 / 计费 / 前端)待写。共享前置轨是其余所有轨的前提,先执行它。

## 命令（当前阶段）

仓库尚无可构建代码。**计划 1 执行后**,契约轨在 `contracts/` 下提供(详见该计划与 `contracts/README.md`):

```bash
cd contracts
npm install        # 装 spectral/prism/vitest 工具链
npm run lint       # Spectral 校验 openapi.yaml 与 cv-service.yaml
npm test           # example↔schema 一致性 + Prism Mock 冒烟(Vitest)
npm run mock       # 起 Mock Server(http://localhost:4010),供前端开发
```

前端(Taro)、后端(Java/Maven)、算法(Python/uv)的命令在各自轨的计划落地时补充;均为子项目独立构建,IDE 各开各的子目录,不在仓根打开。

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

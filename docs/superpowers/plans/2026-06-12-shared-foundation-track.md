# 共享前置轨（契约 + Mock + 骨架）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 PRD 附录 A 锁成一份可校验的 OpenAPI 契约 + 一个能跑的 Mock Server + 一份 CV 内部契约，作为前端(Taro 3版本)/后端(Java)/算法(Python)三轨并行的唯一真相源与接缝。

**Architecture:** 单仓 monorepo。`contracts/` 是唯一真相源:OpenAPI 3.0 描述对外 REST 契约,Spectral 做静态校验,Prism 据契约起 Mock,Vitest 校验 example 与 schema 一致;`cv-service.yaml` 描述 Java↔Python 的 CV 内部契约。前端对 Mock 开发、后端按契约实现、算法按 CV 契约实现,谁不符合契约谁错。

**Tech Stack:** OpenAPI 3.0(版本与全栈选型以 `docs/技术栈决策记录.md` ADR 为准) · `@stoplight/spectral-cli`(lint) · `@stoplight/prism-cli`(mock) · Vitest(契约测试) · Node 22 / npm 10。本轨**不写任何业务代码**,只产出契约、校验与 Mock。

**Source of truth:** `docs/窗鉴-PRD-功能需求文档.md`(下称 PRD) 附录 A/B + 各能力域固化字段(§3.7/3.8、§4.6/4.7、§5.4、§6.4、§7.7、§8.6、§9.7);`docs/系统窗AI自动评分系统-技术方案.md`(下称技术方案) §13.2/13.3。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `.gitignore`(仓根) | 收口三套构建产物 |
| `docs/DEVELOPMENT.md` | monorepo 开发导航(不动 handoff README.md) |
| `apps/miniapp/.gitkeep` 等 | 占位三轨子目录 |
| `contracts/package.json` | 契约轨 Node 工程与脚本 |
| `contracts/.spectral.yaml` | OpenAPI lint 规则 |
| `contracts/openapi.yaml` | 对外 REST 契约(唯一真相源) |
| `contracts/cv-service.yaml` | Java↔Python CV 内部契约 |
| `contracts/test/examples.test.mjs` | 校验 example 符合 schema |
| `contracts/test/mock-smoke.test.mjs` | 启 Prism 冒烟测试关键端点 |
| `contracts/README.md` | 契约用法 + 三轨 codegen 指引 |

每个 OpenAPI 能力域单独成 task,paths 引用 `components/schemas` 复用,避免重复定义。

---

### Task 1: Monorepo 根骨架

**Files:**
- Create: `.gitignore`
- Create: `docs/DEVELOPMENT.md`
- Create: `apps/miniapp/.gitkeep`、`services/api/.gitkeep`、`services/cv/.gitkeep`、`contracts/.gitkeep`

- [ ] **Step 1: 创建仓根 `.gitignore`**

```gitignore
# Node (前端 Taro / 契约)
node_modules/
dist/
.cache/
*.log

# Java (services/api)
target/
build/
*.class
.gradle/

# Python (services/cv)
.venv/
__pycache__/
*.pyc
.pytest_cache/

# IDE / OS
.idea/
.vscode/
.DS_Store
Thumbs.db
```

- [ ] **Step 2: 创建三轨占位目录**

```bash
mkdir -p apps/miniapp services/api services/cv contracts
touch apps/miniapp/.gitkeep services/api/.gitkeep services/cv/.gitkeep contracts/.gitkeep
```

- [ ] **Step 3: 创建 `docs/DEVELOPMENT.md`**

```markdown
# 窗鉴 monorepo 开发导航

| 子项目 | 路径 | 技术栈 | 如何打开 |
|---|---|---|---|
| 契约(真相源) | `contracts/` | OpenAPI 3.0 + Spectral + Prism | VSCode 开 `contracts/` |
| 前端 | `apps/miniapp/` | Taro(React+TS),微信小程序 | VSCode 开 `apps/miniapp/` |
| 后端主干 | `services/api/` | Java Spring Boot | IntelliJ 开 `services/api/` |
| 算法 | `services/cv/` | Python FastAPI + OpenCV | PyCharm/VSCode 开 `services/cv/` |

## 铁律
1. 任何接口变更,先改 `contracts/`,同一 PR 带三轨适配。契约是唯一真相源。
2. 各子项目构建独立:Maven 只认 `services/api/`,Taro 只认 `apps/miniapp/`。
3. IDE 各开各的子目录,不要在仓根打开,避免噪音。

## 契约轨怎么跑
见 `contracts/README.md`:`npm run lint`(校验)、`npm test`(契约测试)、`npm run mock`(起 Mock)。
```

- [ ] **Step 4: 验证结构存在**

Run: `git status --short && ls apps services contracts`
Expected: 列出新增的 `.gitignore`、`docs/DEVELOPMENT.md`、三轨目录及 `.gitkeep`。

- [ ] **Step 5: Commit**

```bash
git add .gitignore docs/DEVELOPMENT.md apps services contracts
git commit -m "chore: scaffold monorepo skeleton (apps/services/contracts)"
```

---

### Task 2: 契约轨工具链（Spectral + Prism + Vitest）

**Files:**
- Create: `contracts/package.json`
- Create: `contracts/.spectral.yaml`
- Create: `contracts/vitest.config.mjs`

- [ ] **Step 1: 创建 `contracts/package.json`**

```json
{
  "name": "@chuangjian/contracts",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "lint": "spectral lint openapi.yaml cv-service.yaml --ruleset .spectral.yaml",
    "mock": "prism mock openapi.yaml --port 4010",
    "mock:detached": "prism mock openapi.yaml --port 4010 &",
    "test": "vitest run"
  },
  "devDependencies": {
    "@stoplight/spectral-cli": "^6.14.2",
    "@stoplight/prism-cli": "^5.12.0",
    "vitest": "^2.1.8",
    "ajv": "^8.17.1",
    "ajv-formats": "^3.0.1",
    "@apidevtools/swagger-parser": "^10.1.0",
    "undici": "^6.21.0"
  }
}
```

- [ ] **Step 2: 创建 `contracts/.spectral.yaml`**

```yaml
extends: ["spectral:oas"]
rules:
  # Google AIP 风格自定义方法路径(如 /images:detect-slot)包含冒号,放宽路径命名告警
  path-keys-no-trailing-slash: true
  operation-operationId: error
  operation-tag-defined: error
  oas3-schema: error
  # 允许中文 description
  info-contact: off
  info-license: off
  oas3-unused-component: warn
```

- [ ] **Step 3: 创建 `contracts/vitest.config.mjs`**

```javascript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.mjs"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
```

- [ ] **Step 4: 安装依赖**

Run: `cd contracts && npm install`
Expected: 生成 `node_modules/` 与 `package-lock.json`,无报错。

- [ ] **Step 5: Commit**

```bash
git add contracts/package.json contracts/.spectral.yaml contracts/vitest.config.mjs contracts/package-lock.json
git commit -m "chore(contracts): add spectral/prism/vitest toolchain"
```

---

### Task 3: OpenAPI 骨架 + 共享组件（安全/错误/通用 schema）

**Files:**
- Create: `contracts/openapi.yaml`

- [ ] **Step 1: 写入 OpenAPI 骨架与共享组件**

```yaml
openapi: 3.0.3
info:
  title: 窗鉴 · 系统窗 AI 评分 API
  version: 0.1.0
  description: |
    对外 REST 契约,与端解耦(小程序/H5/App 共用)。鉴权用 Bearer Token(设备态或正式账号)。
    真相源:PRD 附录 A/B + 各能力域固化字段。
servers:
  - url: https://api.example.com/v1
    description: 生产(占位)
  - url: http://localhost:4010
    description: Prism Mock
tags:
  - name: auth
  - name: collect
  - name: quality
  - name: assessment
  - name: report
  - name: history
  - name: billing
security:
  - bearerAuth: []
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      description: 设备态或正式账号 token;token 内含 subject_type(device|user)
  schemas:
    Error:
      type: object
      required: [code, message]
      properties:
        code:
          type: string
          description: 错误码,见 PRD §11.2
          example: LOGIN_REQUIRED
        message:
          type: string
          example: 请先登录
    Quota:
      type: object
      required: [free_remaining, free_reset_at, paid_balance, reserved_count]
      properties:
        free_remaining: { type: integer, example: 3 }
        free_reset_at: { type: string, format: date-time }
        paid_balance: { type: integer, example: 10 }
        reserved_count: { type: integer, example: 1 }
    Slot:
      type: string
      enum: [OVERALL, CORNER, HARDWARE, SECTION, DRAINAGE, SEAL, UNKNOWN]
    Tier:
      type: string
      enum: [卓越, 良好, 一般, 较差]
    Confidence:
      type: string
      enum: [high, medium, low]
    AssessmentState:
      type: string
      enum: [CREATED, COLLECTING, QUEUED, QUALITY_GATE, MEASURING, AGGREGATING, COMPLETED, BLOCKED_RESHOOT, BLOCKED_AUTHENTICITY, FAILED]
  responses:
    Unauthorized:
      description: 需登录或 token 过期(LOGIN_REQUIRED / TOKEN_EXPIRED)
      content:
        application/json:
          schema: { $ref: "#/components/schemas/Error" }
    QuotaExceeded:
      description: 配额不足
      content:
        application/json:
          schema:
            type: object
            required: [code, quota_snapshot, recommended_action]
            properties:
              code: { type: string, enum: [QUOTA_EXCEEDED] }
              quota_snapshot: { $ref: "#/components/schemas/Quota" }
              recommended_action:
                type: string
                enum: [login, purchase, wait_reset]
    RateLimited:
      description: 限流(RATE_LIMITED / CONCURRENT_LIMIT_EXCEEDED / UPLOAD_LIMIT_EXCEEDED / SMS_RATE_LIMITED)
      content:
        application/json:
          schema: { $ref: "#/components/schemas/Error" }
paths: {}
```

- [ ] **Step 2: 校验通过**

Run: `cd contracts && npm run lint`
Expected: `openapi.yaml` 无 error(`cv-service.yaml` 此时不存在,lint 命令会报找不到文件——本步先单独校验:`npx spectral lint openapi.yaml --ruleset .spectral.yaml`,应 0 error)。

- [ ] **Step 3: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): openapi skeleton with shared components"
```

---

### Task 4: Auth 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`(`paths:` 与 `components/schemas`)

来源:PRD §3.5/§3.7/§3.8。

- [ ] **Step 1: 在 `components/schemas` 增加 Auth 相关 schema**

在 `components/schemas` 下追加:

```yaml
    TokenPair:
      type: object
      required: [access_token, refresh_token, subject_type]
      properties:
        access_token: { type: string }
        refresh_token: { type: string }
        subject_type: { type: string, enum: [device, user] }
        migrated: { type: boolean, description: 登录是否触发设备态数据迁移 }
    Me:
      type: object
      required: [subject_type, device_user_id, quota]
      properties:
        subject_type: { type: string, enum: [device, user] }
        device_user_id: { type: string }
        user_id: { type: string, nullable: true }
        phone_masked: { type: string, nullable: true, example: "138****8888" }
        wechat_bound: { type: boolean }
        quota: { $ref: "#/components/schemas/Quota" }
        recent_assessments:
          type: array
          items:
            type: object
            properties:
              assessment_id: { type: string }
              label: { type: string }
              tier: { $ref: "#/components/schemas/Tier" }
              score: { type: integer }
              date: { type: string, format: date-time }
              imgs: { type: integer }
```

- [ ] **Step 2: 在 `paths` 增加 Auth 端点**

把 `paths: {}` 替换为以下内容(后续 task 继续往 `paths` 里追加):

```yaml
paths:
  /auth/anonymous:
    post:
      tags: [auth]
      operationId: authAnonymous
      security: []
      summary: 签发设备态 token + device_user_id
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/TokenPair" }
              example: { access_token: "at_dev_x", refresh_token: "rt_dev_x", subject_type: device, migrated: false }
  /auth/sms-code:
    post:
      tags: [auth]
      operationId: authSmsCode
      security: []
      summary: 发送手机验证码(需图形/滑块验证)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [phone, captcha_token]
              properties:
                phone: { type: string }
                captcha_token: { type: string }
      responses:
        "204": { description: 已发送 }
        "429": { $ref: "#/components/responses/RateLimited" }
  /auth/login:
    post:
      tags: [auth]
      operationId: authLogin
      security: []
      summary: 统一登录(phone|wechat)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [channel]
              properties:
                channel: { type: string, enum: [phone, wechat] }
                phone: { type: string }
                sms_code: { type: string }
                wechat_code: { type: string }
      responses:
        "200":
          description: 登录成功
          content:
            application/json:
              schema: { $ref: "#/components/schemas/TokenPair" }
              example: { access_token: "at_user_x", refresh_token: "rt_user_x", subject_type: user, migrated: true }
  /auth/refresh:
    post:
      tags: [auth]
      operationId: authRefresh
      security: []
      summary: refresh token 续期
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [refresh_token]
              properties:
                refresh_token: { type: string }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/TokenPair" }
        "401": { $ref: "#/components/responses/Unauthorized" }
  /me:
    get:
      tags: [auth]
      operationId: getMe
      summary: 当前主体信息 + 配额概览
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Me" }
              example:
                subject_type: user
                device_user_id: "dev_x"
                user_id: "usr_x"
                phone_masked: "138****8888"
                wechat_bound: true
                quota: { free_remaining: 3, free_reset_at: "2026-07-01T00:00:00Z", paid_balance: 10, reserved_count: 0 }
                recent_assessments:
                  - { assessment_id: "as_1", label: "客厅推拉主窗", tier: 良好, score: 79, date: "2026-06-10T00:00:00Z", imgs: 6 }
        "401": { $ref: "#/components/responses/Unauthorized" }
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): auth domain endpoints"
```

---

### Task 5: 采集与上传 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`

来源:PRD §4.6/§4.7、附录 B.2。

- [ ] **Step 1: 增加 schema(UploadCredential / ImageRegistration / DetectSlot / Assessment)**

在 `components/schemas` 追加:

```yaml
    UploadCredential:
      type: object
      required: [object_key, upload_url, expires_at, max_size_bytes, allowed_content_types]
      properties:
        object_key: { type: string }
        upload_url: { type: string }
        sts: { type: object, additionalProperties: true }
        expires_at: { type: string, format: date-time }
        max_size_bytes: { type: integer, example: 10485760 }
        allowed_content_types:
          type: array
          items: { type: string }
          example: ["image/jpeg", "image/png", "image/heic"]
    ImageRegistration:
      type: object
      required: [image_id, slot, upload_status, quality_status]
      properties:
        image_id: { type: string }
        slot: { $ref: "#/components/schemas/Slot" }
        upload_status: { type: string, enum: [UPLOADING, UPLOADED, UPLOAD_FAILED, DELETED] }
        quality_status: { type: string, enum: [QUALITY_PENDING, QUALITY_PASSED, QUALITY_REJECTED] }
        detect_slot_status:
          type: string
          nullable: true
          enum: [SLOT_DETECTING, SLOT_CONFIRMED, SLOT_LOW_CONFIDENCE]
        selected_for_measurement: { type: boolean }
    DetectSlotResult:
      type: object
      required: [slot, confidence, requires_user_confirmation]
      properties:
        slot: { $ref: "#/components/schemas/Slot" }
        confidence: { type: number, example: 0.92 }
        alternatives:
          type: array
          items:
            type: object
            properties:
              slot: { $ref: "#/components/schemas/Slot" }
              confidence: { type: number }
        requires_user_confirmation: { type: boolean }
    Assessment:
      type: object
      required: [assessment_id, mode, state]
      properties:
        assessment_id: { type: string }
        owner:
          type: object
          properties:
            type: { type: string, enum: [device, user] }
            id: { type: string }
        mode: { type: string, enum: [full, partial] }
        state: { $ref: "#/components/schemas/AssessmentState" }
        label: { type: string }
        report_version: { type: integer }
        collect_progress:
          type: object
          description: 各图位已采集张数 + 必选完成度(供采集页进度环)
          additionalProperties: true
        created_at: { type: string, format: date-time }
        completed_at: { type: string, nullable: true, format: date-time }
```

- [ ] **Step 2: 增加采集端点**

在 `paths` 追加:

```yaml
  /assessments:
    post:
      tags: [collect]
      operationId: createAssessment
      summary: 创建评测(mode=full|partial)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [mode]
              properties:
                mode: { type: string, enum: [full, partial] }
                label: { type: string }
      responses:
        "201":
          description: created
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Assessment" }
              example: { assessment_id: "as_1", mode: full, state: CREATED, created_at: "2026-06-10T00:00:00Z" }
        "401": { $ref: "#/components/responses/Unauthorized" }
  /upload-credential:
    get:
      tags: [collect]
      operationId: getUploadCredential
      summary: OSS 直传凭证
      parameters:
        - { name: assessment_id, in: query, required: true, schema: { type: string } }
        - { name: content_type, in: query, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/UploadCredential" }
              example:
                object_key: "as_1/overall_1.jpg"
                upload_url: "https://oss.example.com/put?sig=..."
                expires_at: "2026-06-10T00:10:00Z"
                max_size_bytes: 10485760
                allowed_content_types: ["image/jpeg", "image/png", "image/heic"]
  /assessments/{id}/images:
    post:
      tags: [collect]
      operationId: registerImage
      summary: 登记已传图片,触发单图质检
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [object_key]
              properties:
                object_key: { type: string }
                slot: { $ref: "#/components/schemas/Slot" }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/ImageRegistration" }
              example: { image_id: "img_1", slot: CORNER, upload_status: UPLOADED, quality_status: QUALITY_PENDING, detect_slot_status: SLOT_CONFIRMED, selected_for_measurement: true }
        "429": { $ref: "#/components/responses/RateLimited" }
    delete:
      tags: [collect]
      operationId: deleteImage
      summary: 删除/替换图片
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
        - { name: imageId, in: path, required: true, schema: { type: string } }
      responses:
        "204": { description: deleted }
  /images:detect-slot:
    post:
      tags: [collect]
      operationId: detectSlot
      summary: 随手上传自动识别角度
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [object_key]
              properties:
                object_key: { type: string }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/DetectSlotResult" }
              example: { slot: SECTION, confidence: 0.92, alternatives: [{ slot: OVERALL, confidence: 0.05 }], requires_user_confirmation: false }
  /assessments/{id}:
    get:
      tags: [collect]
      operationId: getAssessment
      summary: 评测详情(含采集进度)
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Assessment" }
        "404":
          description: not found
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Error" }
    patch:
      tags: [history]
      operationId: renameAssessment
      summary: 重命名记录
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [label]
              properties: { label: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Assessment" }
    delete:
      tags: [history]
      operationId: deleteAssessment
      summary: 删除记录(联动隐私清理:图片+中间产物+分享失效)
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "204": { description: deleted }
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): collect & upload domain endpoints"
```

---

### Task 6: 质检 + 评测编排 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`

来源:PRD §5.4、§6.4、附录 A.1。

- [ ] **Step 1: 增加 schema(QualityRejected / AuthenticityFailed / AssessmentStatus)**

在 `components/schemas` 追加:

```yaml
    QualityCheckEnum:
      type: string
      enum: [BLURRY, UNDEREXPOSED, OVEREXPOSED, BACKLIT, OCCLUDED, SUBJECT_MISSING, INCOMPLETE_OBJECT, RESOLUTION_TOO_LOW, INCONSISTENT_OBJECT, SUSPECTED_RENDER]
    QualityRejected:
      type: object
      required: [code, assessment_id, blocked_slots, details]
      properties:
        code: { type: string, enum: [QUALITY_REJECTED] }
        assessment_id: { type: string }
        blocked_slots:
          type: array
          items: { $ref: "#/components/schemas/Slot" }
        details:
          type: array
          items:
            type: object
            properties:
              image_id: { type: string }
              slot: { $ref: "#/components/schemas/Slot" }
              failed_checks:
                type: array
                items: { $ref: "#/components/schemas/QualityCheckEnum" }
              reshoot_hint: { type: string }
              can_retry: { type: boolean }
    AuthenticityFailed:
      type: object
      required: [code, verdict, confidence, charged]
      properties:
        code: { type: string, enum: [AUTHENTICITY_FAILED] }
        verdict: { type: string, enum: [suspected_render, suspected_stolen, uncertain] }
        confidence: { $ref: "#/components/schemas/Confidence" }
        reason_codes:
          type: array
          items: { type: string }
        consumer_message: { type: string }
        charged: { type: boolean, enum: [false] }
    AssessmentStatus:
      type: object
      required: [assessment_id, state, progress, result_ready]
      properties:
        assessment_id: { type: string }
        state: { $ref: "#/components/schemas/AssessmentState" }
        current_stage: { type: string, enum: [QUEUED, QUALITY_GATE, MEASURING, AGGREGATING] }
        progress: { type: integer, minimum: 0, maximum: 100 }
        eta_seconds: { type: integer }
        next_poll_ms: { type: integer }
        dimensions:
          type: array
          items:
            type: object
            properties:
              label: { type: string }
              phase: { type: string, enum: [done, active, pending] }
        quota_reservation: { type: string, enum: [reserved, confirmed, released] }
        result_ready: { type: boolean }
        failure_reason: { type: string, nullable: true }
        retryable: { type: boolean }
```

- [ ] **Step 2: 增加质检 + 评测端点**

在 `paths` 追加:

```yaml
  /images/{id}/quality-check:
    post:
      tags: [quality]
      operationId: qualityCheck
      summary: 单图即时门控(供拍摄页 L1)
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  image_id: { type: string }
                  passed: { type: boolean }
                  failed_checks:
                    type: array
                    items: { $ref: "#/components/schemas/QualityCheckEnum" }
                  hint: { type: string }
              example: { image_id: "img_1", passed: false, failed_checks: [UNDEREXPOSED], hint: "光线偏暗,靠近窗户可提升清晰度" }
  /assessments/{id}/submit:
    post:
      tags: [assessment]
      operationId: submitAssessment
      summary: 提交测量(幂等)
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
        - { name: Idempotency-Key, in: header, required: false, schema: { type: string } }
      responses:
        "202":
          description: 已受理,转异步
          content:
            application/json:
              schema: { $ref: "#/components/schemas/AssessmentStatus" }
        "402": { $ref: "#/components/responses/QuotaExceeded" }
        "409":
          description: 真实性不通过
          content:
            application/json:
              schema: { $ref: "#/components/schemas/AuthenticityFailed" }
        "422":
          description: 质检硬打回
          content:
            application/json:
              schema: { $ref: "#/components/schemas/QualityRejected" }
  /assessments/{id}/status:
    get:
      tags: [assessment]
      operationId: getAssessmentStatus
      summary: 轮询评测进度
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/AssessmentStatus" }
              example:
                assessment_id: "as_1"
                state: MEASURING
                current_stage: MEASURING
                progress: 62
                eta_seconds: 12
                next_poll_ms: 1500
                dimensions:
                  - { label: "型材诚意", phase: done }
                  - { label: "拼角工艺", phase: done }
                  - { label: "喷涂润泽", phase: active }
                  - { label: "五金品质", phase: pending }
                quota_reservation: reserved
                result_ready: false
                failure_reason: null
                retryable: false
  /assessments/{id}/resubmit:
    post:
      tags: [assessment]
      operationId: resubmitAssessment
      summary: 补全后增量重算
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "202":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  assessment_id: { type: string }
                  report_version: { type: integer }
                  state: { $ref: "#/components/schemas/AssessmentState" }
                  newly_unlocked_dimensions:
                    type: array
                    items: { type: string }
                  charged: { type: boolean }
              example: { assessment_id: "as_1", report_version: 2, state: QUEUED, newly_unlocked_dimensions: ["D9_壁厚", "D9_隔热条"], charged: false }
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): quality gate & assessment orchestration endpoints"
```

---

### Task 7: 报告 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`

来源:PRD §7.7、技术方案 §13.4/13.5。

- [ ] **Step 1: 增加 Report / EvidenceBox / DimensionScore schema**

在 `components/schemas` 追加:

```yaml
    EvidenceBox:
      type: object
      properties:
        image_id: { type: string }
        bbox:
          type: array
          items: { type: number }
          minItems: 4
          maxItems: 4
        note: { type: string }
    ScoreRange:
      type: object
      properties:
        min: { type: integer }
        median: { type: integer }
        max: { type: integer }
    DimensionScore:
      type: object
      required: [dimension, status]
      properties:
        dimension: { type: string, example: "D4" }
        label: { type: string }
        status: { type: string, enum: [scored, abstained] }
        score_range: { $ref: "#/components/schemas/ScoreRange" }
        confidence: { $ref: "#/components/schemas/Confidence" }
        variance: { type: number }
        evidence_boxes:
          type: array
          items: { $ref: "#/components/schemas/EvidenceBox" }
        challenger_flag: { type: boolean }
        abstain_reason: { type: string, nullable: true }
    Report:
      type: object
      required: [report_type, detail, disclaimer]
      properties:
        report_type: { type: string, enum: [full, partial, unauthentic] }
        detail: { type: string, enum: [summary, full] }
        overall:
          type: object
          nullable: true
          properties:
            score_range: { $ref: "#/components/schemas/ScoreRange" }
            tier: { $ref: "#/components/schemas/Tier" }
            confidence: { $ref: "#/components/schemas/Confidence" }
            hard_cap_triggered: { type: boolean }
            hard_cap_reason: { type: string, nullable: true }
        completeness:
          type: object
          properties:
            complete: { type: boolean }
            missing_slots: { type: array, items: { $ref: "#/components/schemas/Slot" } }
            abstained_dimensions: { type: array, items: { type: string } }
        dimensions:
          type: array
          items: { $ref: "#/components/schemas/DimensionScore" }
        authenticity:
          type: object
          properties:
            verdict: { type: string, enum: [real, suspected_render, suspected_stolen, uncertain] }
            confidence: { $ref: "#/components/schemas/Confidence" }
        consumer_summary:
          type: object
          properties:
            headline: { type: string }
            improvement_tips: { type: array, items: { type: string } }
        disclaimer: { type: string }
```

- [ ] **Step 2: 增加报告端点**

在 `paths` 追加:

```yaml
  /assessments/{id}/report:
    get:
      tags: [report]
      operationId: getReport
      summary: 获取报告(full|partial|unauthentic 三态)
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
        - { name: detail, in: query, required: false, schema: { type: string, enum: [summary, full], default: summary } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Report" }
              example:
                report_type: full
                detail: summary
                overall: { score_range: { min: 75, median: 79, max: 83 }, tier: 良好, confidence: high, hard_cap_triggered: false, hard_cap_reason: null }
                completeness: { complete: false, missing_slots: [SECTION], abstained_dimensions: ["D9"] }
                dimensions:
                  - { dimension: "D4", label: "拼角工艺", status: scored, score_range: { min: 68, median: 72, max: 76 }, confidence: high, variance: 1.0, evidence_boxes: [{ image_id: "img_corner_1", bbox: [55, 26, 96, 92], note: "胶线 0.8mm,略粗于标准" }], challenger_flag: false, abstain_reason: null }
                  - { dimension: "D9", label: "壁厚/隔热条", status: abstained, abstain_reason: "未采集型材断面图位,补拍后可解锁" }
                authenticity: { verdict: real, confidence: high }
                consumer_summary: { headline: "整体可靠,五金与喷涂突出", improvement_tips: ["拼角胶线偏粗", "密封胶条转角轻微塌陷"] }
                disclaimer: "本结果为辅助参考,非专业鉴定或法律依据。"
  /assessments/{id}/report:share:
    post:
      tags: [report]
      operationId: shareReport
      summary: 生成分享凭证
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  share_id: { type: string }
                  share_url: { type: string }
                  expires_at: { type: string, format: date-time }
                  permission: { type: string, enum: [public_readonly] }
              example: { share_id: "sh_1", share_url: "https://s.example.com/sh_1", expires_at: "2026-06-17T00:00:00Z", permission: public_readonly }
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): report domain endpoints"
```

---

### Task 8: 历史 + 补全 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`

来源:PRD §8.1/§8.6。(重命名/删除已在 Task 5 的 `/assessments/{id}` 定义。)

- [ ] **Step 1: 增加 MissingSlots schema**

在 `components/schemas` 追加:

```yaml
    MissingSlots:
      type: object
      properties:
        missing_slots: { type: array, items: { $ref: "#/components/schemas/Slot" } }
        unlock_dimensions: { type: array, items: { type: string } }
        required_for_overall: { type: array, items: { $ref: "#/components/schemas/Slot" } }
        optional_improvements: { type: array, items: { $ref: "#/components/schemas/Slot" } }
    AssessmentListItem:
      type: object
      properties:
        assessment_id: { type: string }
        label: { type: string }
        tier: { $ref: "#/components/schemas/Tier" }
        score: { type: integer }
        date: { type: string, format: date-time }
        imgs: { type: integer }
```

- [ ] **Step 2: 增加历史端点**

在 `paths` 追加:

```yaml
  /assessments:get:
    parameters: []
  # 注:列表用 GET /assessments;OpenAPI 不允许同 path 重复,故列表合并进 Task5 的 /assessments。见下方说明改为追加 get。
```

> 说明:`/assessments` 的 `post` 已在 Task 5 定义。OpenAPI 同一 path 下 `get` 与 `post` 并存,**不要新建 path 段**,而是在 Task 5 写入的 `/assessments:` 节点下追加 `get:`。下面给出要追加到 `/assessments:` 的 `get` 定义:

```yaml
    get:
      tags: [history]
      operationId: listAssessments
      summary: 历史列表(支持 tier 筛选 / 分页)
      parameters:
        - { name: tier, in: query, required: false, schema: { $ref: "#/components/schemas/Tier" } }
        - { name: cursor, in: query, required: false, schema: { type: string } }
        - { name: limit, in: query, required: false, schema: { type: integer, default: 20 } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  items: { type: array, items: { $ref: "#/components/schemas/AssessmentListItem" } }
                  next_cursor: { type: string, nullable: true }
              example:
                items:
                  - { assessment_id: "as_1", label: "客厅推拉主窗", tier: 良好, score: 79, date: "2026-06-10T00:00:00Z", imgs: 6 }
                next_cursor: null
```

并新增独立 path:

```yaml
  /assessments:stats:
    get:
      tags: [history]
      operationId: getAssessmentStats
      summary: 聚合统计(已检测窗数/平均分/待补拍项)
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  total: { type: integer }
                  avg_score: { type: integer }
                  pending_reshoot: { type: integer }
              example: { total: 3, avg_score: 77, pending_reshoot: 1 }
  /assessments/{id}/missing-slots:
    get:
      tags: [history]
      operationId: getMissingSlots
      summary: 缺失图位与可解锁维度
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/MissingSlots" }
              example: { missing_slots: [SECTION, DRAINAGE], unlock_dimensions: ["D9_壁厚", "D9_隔热条", "D6_排水"], required_for_overall: [], optional_improvements: [SECTION, DRAINAGE, SEAL] }
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error(如报 `/assessments` path 重复,说明误新建了 path 段,删掉重复,把 `get` 合并到 Task5 的 `/assessments:` 节点)。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): history & completion endpoints"
```

---

### Task 9: 配额计费 能力域端点

**Files:**
- Modify: `contracts/openapi.yaml`

来源:PRD §9.5/§9.7、附录 B.3。

- [ ] **Step 1: 增加 Product / Order / WalletTxn schema**

在 `components/schemas` 追加:

```yaml
    Product:
      type: object
      properties:
        product_id: { type: string }
        title: { type: string }
        credits: { type: integer }
        amount_fen: { type: integer }
    Order:
      type: object
      properties:
        order_id: { type: string }
        product_id: { type: string }
        channel: { type: string, enum: [wechat, apple, alipay] }
        amount_fen: { type: integer }
        status: { type: string, enum: [created, paid, refunded] }
        credits: { type: integer }
        pay_params: { type: object, additionalProperties: true, description: 各端拉起支付的参数(占位) }
    WalletTxn:
      type: object
      properties:
        txn_id: { type: string }
        type: { type: string, enum: [consume, purchase, refund, reserve, release] }
        amount: { type: integer }
        ref_assessment: { type: string, nullable: true }
        created_at: { type: string, format: date-time }
```

- [ ] **Step 2: 增加计费端点**

在 `paths` 追加:

```yaml
  /quota:
    get:
      tags: [billing]
      operationId: getQuota
      summary: 免费+付费余额
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Quota" }
              example: { free_remaining: 3, free_reset_at: "2026-07-01T00:00:00Z", paid_balance: 10, reserved_count: 1 }
  /products:
    get:
      tags: [billing]
      operationId: listProducts
      summary: 次数包商品
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { type: array, items: { $ref: "#/components/schemas/Product" } }
              example: [{ product_id: "p10", title: "10 次包", credits: 10, amount_fen: 1990 }]
  /orders:
    post:
      tags: [billing]
      operationId: createOrder
      summary: 下单
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [product_id, channel]
              properties:
                product_id: { type: string }
                channel: { type: string, enum: [wechat, apple, alipay] }
      responses:
        "201":
          description: created
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Order" }
              example: { order_id: "o_1", product_id: "p10", channel: wechat, amount_fen: 1990, status: created, credits: 10, pay_params: {} }
  /payments/callback/{channel}:
    post:
      tags: [billing]
      operationId: paymentCallback
      security: []
      summary: 支付回调(幂等,按签名校验)
      parameters:
        - { name: channel, in: path, required: true, schema: { type: string, enum: [wechat, apple, alipay] } }
      responses:
        "200": { description: 已处理 }
  /wallet/transactions:
    get:
      tags: [billing]
      operationId: listWalletTransactions
      summary: 余额流水
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema: { type: array, items: { $ref: "#/components/schemas/WalletTxn" } }
              example: [{ txn_id: "t_1", type: consume, amount: -1, ref_assessment: "as_1", created_at: "2026-06-10T00:00:00Z" }]
```

- [ ] **Step 3: 校验通过**

Run: `cd contracts && npx spectral lint openapi.yaml --ruleset .spectral.yaml`
Expected: 0 error。

- [ ] **Step 4: Commit**

```bash
git add contracts/openapi.yaml
git commit -m "feat(contracts): quota & billing endpoints"
```

---

### Task 10: Example ↔ Schema 一致性测试

**Files:**
- Create: `contracts/test/examples.test.mjs`

确保每个 response example 都符合其 schema(契约不自相矛盾)。

- [ ] **Step 1: 写测试**

```javascript
import { describe, it, expect, beforeAll } from "vitest";
import SwaggerParser from "@apidevtools/swagger-parser";
import Ajv from "ajv";
import addFormats from "ajv-formats";

let api;
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);

beforeAll(async () => {
  api = await SwaggerParser.dereference("openapi.yaml");
});

function collectExamples(api) {
  const cases = [];
  for (const [p, ops] of Object.entries(api.paths || {})) {
    for (const [method, op] of Object.entries(ops)) {
      if (!op?.responses) continue;
      for (const [code, resp] of Object.entries(op.responses)) {
        const json = resp?.content?.["application/json"];
        if (json?.example && json?.schema) {
          cases.push({ id: `${method.toUpperCase()} ${p} ${code}`, schema: json.schema, example: json.example });
        }
      }
    }
  }
  return cases;
}

describe("openapi examples conform to schemas", () => {
  it("collects at least one example", async () => {
    expect(collectExamples(api).length).toBeGreaterThan(0);
  });

  it("every response example validates against its schema", async () => {
    const failures = [];
    for (const c of collectExamples(api)) {
      const validate = ajv.compile(c.schema);
      if (!validate(c.example)) {
        failures.push(`${c.id}: ${ajv.errorsText(validate.errors)}`);
      }
    }
    expect(failures, failures.join("\n")).toEqual([]);
  });
});
```

- [ ] **Step 2: 运行测试,应通过**

Run: `cd contracts && npm test`
Expected: 2 个用例 PASS。若某 example 不符 schema → 报具体路径,回到对应 Task 修正 example 或 schema。

- [ ] **Step 3: Commit**

```bash
git add contracts/test/examples.test.mjs
git commit -m "test(contracts): example-schema conformance"
```

---

### Task 11: Prism Mock + 冒烟测试

**Files:**
- Create: `contracts/test/mock-smoke.test.mjs`

启动 Prism Mock,验证关键端点返回符合 schema 的响应。

- [ ] **Step 1: 写冒烟测试(自带启停 Prism)**

```javascript
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn } from "node:child_process";
import { request } from "undici";

let proc;
const BASE = "http://127.0.0.1:4010";

async function waitReady(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await request(`${BASE}/me`, { headers: { authorization: "Bearer x" } });
      if (res.statusCode > 0) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("prism not ready");
}

beforeAll(async () => {
  proc = spawn("npx", ["prism", "mock", "openapi.yaml", "--port", "4010"], { shell: true, stdio: "ignore" });
  await waitReady();
});

afterAll(() => { proc?.kill(); });

describe("prism mock smoke", () => {
  it("GET /me returns subject_type + quota", async () => {
    const res = await request(`${BASE}/me`, { headers: { authorization: "Bearer x" } });
    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(body).toHaveProperty("subject_type");
    expect(body).toHaveProperty("quota.free_remaining");
  });

  it("GET /assessments/{id}/status returns progress + dimensions", async () => {
    const res = await request(`${BASE}/assessments/as_1/status`, { headers: { authorization: "Bearer x" } });
    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(body).toHaveProperty("state");
    expect(Array.isArray(body.dimensions)).toBe(true);
  });

  it("GET /assessments/{id}/report returns report_type + disclaimer", async () => {
    const res = await request(`${BASE}/assessments/as_1/report`, { headers: { authorization: "Bearer x" } });
    expect(res.statusCode).toBe(200);
    const body = await res.body.json();
    expect(["full", "partial", "unauthentic"]).toContain(body.report_type);
    expect(body).toHaveProperty("disclaimer");
  });
});
```

- [ ] **Step 2: 运行,应通过**

Run: `cd contracts && npm test`
Expected: Task 10 与本测试全部 PASS。若 Prism 起不来,确认 4010 端口未被占用。

- [ ] **Step 3: Commit**

```bash
git add contracts/test/mock-smoke.test.mjs
git commit -m "test(contracts): prism mock smoke tests"
```

---

### Task 12: CV 内部契约（Java ↔ Python）

**Files:**
- Create: `contracts/cv-service.yaml`

来源:技术方案 §13.2(质量门控)、§13.3(确定性 CV 测量)。Java 调 Python CV 服务的契约。

- [ ] **Step 1: 写 CV 内部契约**

```yaml
openapi: 3.0.3
info:
  title: 窗鉴 CV 内部服务契约(Java ↔ Python)
  version: 0.1.0
  description: 无状态 CV 服务。输入图引用,输出确定性测量与质检指标。对应技术方案 13.2/13.3。
servers:
  - url: http://cv:8000
paths:
  /quality-check:
    post:
      operationId: cvQualityCheck
      summary: 单图质量门控
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [image_ref]
              properties:
                image_ref: { type: string, description: object_key 或可取图的引用 }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  image_id: { type: string }
                  passed: { type: boolean }
                  checks:
                    type: object
                    properties:
                      sharpness: { type: object, properties: { score: { type: number }, passed: { type: boolean } } }
                      exposure: { type: string, enum: [ok, overexposed, underexposed, backlit] }
                      occlusion: { type: object, properties: { detected: { type: boolean } } }
                      subject_present: { type: boolean }
                      resolution_ok: { type: boolean }
                  action: { type: string, enum: [accept, reject_reshoot] }
                  reshoot_hint: { type: string }
              example:
                image_id: "img_1"
                passed: true
                checks: { sharpness: { score: 0.82, passed: true }, exposure: ok, occlusion: { detected: false }, subject_present: true, resolution_ok: true }
                action: accept
                reshoot_hint: ""
  /measure:
    post:
      operationId: cvMeasure
      summary: 确定性测量(按 slot 返回对应测量值)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [image_ref, slot]
              properties:
                image_ref: { type: string }
                slot: { type: string, enum: [OVERALL, CORNER, HARDWARE, SECTION, DRAINAGE, SEAL] }
      responses:
        "200":
          description: ok
          content:
            application/json:
              schema:
                type: object
                properties:
                  image_id: { type: string }
                  measurements:
                    type: object
                    properties:
                      visible_frame_to_glass_ratio: { type: number }
                      corner_glue_line_width_px: { type: number }
                      corner_glue_line_width_mm: { type: number }
                      step_misalignment_px: { type: number }
                      drainage_open_holes_detected: { type: integer }
                      balance_cap_detected: { type: boolean }
              example:
                image_id: "img_corner_1"
                measurements: { corner_glue_line_width_px: 9.6, corner_glue_line_width_mm: 0.8, step_misalignment_px: 2.1 }
```

- [ ] **Step 2: 校验两份契约**

Run: `cd contracts && npm run lint`
Expected: `openapi.yaml` 与 `cv-service.yaml` 均 0 error。

- [ ] **Step 3: Commit**

```bash
git add contracts/cv-service.yaml
git commit -m "feat(contracts): CV internal service contract (java<->python)"
```

---

### Task 13: 契约 README + 三轨 codegen 指引

**Files:**
- Create: `contracts/README.md`

- [ ] **Step 1: 写 README**

```markdown
# contracts — 唯一真相源

`openapi.yaml` 是对外 REST 契约,`cv-service.yaml` 是 Java↔Python 的 CV 内部契约。
**任何接口变更必须先改这里**,同一 PR 带上三轨适配。

## 脚本
- `npm install` — 装工具链
- `npm run lint` — Spectral 静态校验两份契约
- `npm test` — example↔schema 一致性 + Prism Mock 冒烟
- `npm run mock` — 起 Mock Server(`http://localhost:4010`),供前端开发

## 三轨怎么消费契约
- **前端(Taro)**:`npm run mock` 起 Mock;用 `openapi-typescript` 生成 TS 类型:
  `npx openapi-typescript ../contracts/openapi.yaml -o src/api/types.ts`
- **后端(Java)**:用 openapi-generator 生成 DTO/接口骨架:
  `openapi-generator-cli generate -i contracts/openapi.yaml -g spring -o services/api --global-property models,apis`
- **算法(Python)**:按 `cv-service.yaml` 实现 FastAPI;可用 `datamodel-code-generator` 生成 pydantic 模型。

## 约定
- 时间 ISO-8601 UTC;金额最小单位(分);自定义方法用冒号(如 `/images:detect-slot`)。
- 错误码总表见 PRD §11.2;错误响应结构见 `components/responses` 与 PRD §5.4/§3.8。
```

- [ ] **Step 2: 最终全量校验 + 测试**

Run: `cd contracts && npm run lint && npm test`
Expected: lint 0 error;所有 vitest 用例 PASS。

- [ ] **Step 3: Commit**

```bash
git add contracts/README.md
git commit -m "docs(contracts): usage & three-track codegen guide"
```

---

## Self-Review

**Spec coverage(对照 PRD 附录 A 25 个端点):**
- auth(5):anonymous/sms-code/login/refresh/me → Task 4 ✅
- collect(6):assessments(post)/upload-credential/images(post,delete)/detect-slot/assessment(get) → Task 5 ✅
- 质检(1):quality-check → Task 6 ✅
- assessment(3):submit/status/resubmit → Task 6 ✅
- report(2):report/report:share → Task 7 ✅
- history(5):assessments(get)/assessments:stats/missing-slots/rename(patch)/delete → Task 5(patch/delete)+Task 8 ✅
- billing(5):quota/products/orders/payments callback/wallet → Task 9 ✅
- CV 内部契约(质检+测量)→ Task 12 ✅
- 错误响应(QUOTA_EXCEEDED/QUALITY_REJECTED/AUTHENTICITY_FAILED/RateLimited/Unauthorized)→ Task 3/6 ✅

**Placeholder scan:** 无 TBD/TODO;所有 schema、example、测试均给出完整内容。

**Type consistency:** `Slot`/`Tier`/`Confidence`/`AssessmentState`/`Quota`/`ScoreRange`/`EvidenceBox` 在 Task 3/5–9 复用同名 `$ref`;`/assessments` 的 get/post 合并(Task 8 已显式说明不新建 path 段)。

**已知执行注意:**
- Task 8 的 `get /assessments` 必须合并进 Task 5 写入的 `/assessments:` 节点,勿新建重复 path(lint 会报错兜底)。
- Prism/Spectral 首次运行需联网装包(Task 2)。
- 本轨不产出业务代码;Java/Taro/Python 的项目 init 属各自轨的计划。

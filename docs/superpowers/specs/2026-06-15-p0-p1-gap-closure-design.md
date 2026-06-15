# 窗鉴 P0/P1 缺口闭环总设计

日期: 2026-06-15
范围: P0/P1 缺口闭环
关联文档:
- `窗鉴-PRD-功能需求文档.md`
- `系统窗AI自动评分系统-技术方案.md`
- `contracts/openapi.yaml`
- `untitled/project/窗鉴 UI Design.html`
- `docs/plans/2026-06-14-frontend-wiring-design.md`
- `docs/superpowers/plans/2026-06-14-frontend-wiring-track.md`

## 1. 目标与边界

本轮目标是把当前项目与 PRD、设计稿、后端契约之间剩余的 P0/P1 缺口收敛到可实施、可测试、可分批交付的三条轨道:

1. 前端主流程补齐: 补随手上传真实链路、首页真实最近检测、采集图片删改、报告/测量边缘态触发。
2. 后端槽位/质检规则化: 把 `detectSlot` 和 `/images/{id}/quality-check` 从明显占位改为稳定可测规则, 支撑前端联调。
3. 支付与边缘态闭环: 补购买次数包、mock 支付成功、配额刷新, 并把 P1 弹窗接入真实触发点。

明确排除:
- 手机号验证码 UI 不做。本轮保留微信登录现状。
- 不接真实微信支付资金链路。后端 `MockPaymentClient` 可继续存在, 但前端必须按契约走下单、支付、配额刷新闭环。
- 不做 `MultiPickBest` 的多图择优交互。MVP 决策仍是同槽位覆盖最新一张。
- 不重做视觉系统, 不重写已完成页面。只在现有设计语言上补真实交互。

成功标准:
- 用户能从首页进入全面检测和随手上传, 均经过真实创建评测、上传登记、提交、测量、报告链路。
- 关键 PRD 状态有前端承载: 账号/配额、质检打回、证据不足补拍、评测失败、服务不可用、报告分享、删除隐私反馈、补全新版本提示。
- 后端不再用“永远通过”或“只靠 object_key 随意返回”的逻辑作为真实链路的质检/识别行为。object key fixture 规则只允许在 `local/test/mock` profile 中启用。
- 前后端测试能证明契约字段和业务状态按预期传递。

## 2. 当前状态摘要

已实现并可复用:
- 全局 `OverlayHost` + `overlayStore` + `overlayRegistry`。
- `imagePipeline.uploadOne`: `uploadCredential -> OSS PostObject -> detectSlot(按需) -> registerImage -> qualityCheck(imageId)`。
- `capture` 页拍照、相册、翻转、关闭、L1 非阻塞 hint。
- `collect` 页槽位拍摄/上传、提交后 `QUALITY_REJECTED` / `MIN_EVIDENCE_UNMET` 弹层。
- `report` 三态分发、分享弹层、历史重命名/删除、补拍队列。
- 后端已有主要评测、历史、分享、计费、限流、VLM/CV 分阶段类。

仍需处理的事实:
- `upload` 页仍是原型预览式页面, 没有走真实 `uploadOne` 和 `submit`。
- 首页最近检测仍是静态数组。
- 后端 `detectSlot` 主要依赖 object key 字符串, 不能代表图片识别。
- 后端 `/images/{id}/quality-check` 固定返回 `passed=true`。
- 购买次数包只打开弹窗, 没有下单、支付、刷新配额。
- 多个 P1 边缘态有组件和 dev-catalog, 但缺真实触发。

## 3. 设计方案总览

采用“一份总设计 + 三份实现计划”的组织方式。

### 3.1 计划 A: 前端主流程补齐

目的: 补齐用户可见的 P0/P1 流程断点, 让页面行为和 PRD/设计稿一致。

范围:
- `pages/upload`: 随手上传改为真实局部评测链路。
- `pages/home`: 最近检测改读真实接口。
- `pages/collect`: 已填槽位的替换/删除入口接 `ImgSlotAction`。
- `pages/measuring`: 状态机映射补 `Queued`、`StateResume`、`Timeout`、`ServiceDown`。
- `pages/report` / `pages/report-detail`: 证据图加载失败、不可鉴定/全弃权承载、补全新版本提示入口。
- `pages/reshoot`: 补全重算成功后按 `newly_unlocked_dimensions` 触发 `NewVersionAlert`。

不在本轨做:
- 手机号验证码 UI。
- 多图择优 `MultiPickBest`。
- 真支付资金链路。

### 3.2 计划 B: 后端槽位/质检规则化

目的: 把最影响联调可信度的占位逻辑改为确定性、可测、可解释规则。

范围:
- 新增 `SlotDetectionService`, 统一处理 `POST /images:detect-slot` 和未传 slot 的图片登记。
- 新增 `ImageQualityService`, 统一处理 `/images/{id}/quality-check` 和 submit 前 L2 质检汇总。
- `quality-check` 更新 `assessment_image.quality_status`, 返回 `passed/hint/failed_checks`。
- submit 时若 L2 拒绝, 返回 `QUALITY_REJECTED` 且包含 `reshoot_hint`。

原则:
- MVP 不假装已经有真正视觉识别。规则可以是可控、可解释的 local/test/mock fixture, 但真实 profile 不允许把文件名当作视觉证据。
- object key 显式 slot/quality 线索只在 `local/test/mock` profile 生效, 用于可控测试数据。真实 profile 下若 CV/VLM 不可用, slot 必须返回低置信待确认, quality 必须返回待确认或走 CV, 不得自动进入测量。
- L1 即时质检 `passed=false` 不阻塞上传; L2 submit 质检失败才阻断进入测量。

### 3.3 计划 C: 支付与边缘态闭环

目的: 补齐购买次数包和 P1 弹窗的真实触发点, 让设计稿中的边缘态不只停留在预览页。

范围:
- 前端新增/补齐 `billingApi.products`, `billingApi.createOrder`, `billingApi.walletTransactions`。
- `PurchasePackage.onBuy(pkgId)` 调 `POST /orders`, 再通过 `requestWechatPayment(pay_params)` 走 mock 支付。
- mock 支付成功后必须触发后端 callback/测试确认入账, 再刷新 `GET /quota`, 更新 `authStore`, 打开 `PaymentResult`。
- `QuotaExhausted.onUpgrade` 和 `profile` 购买入口共用同一购买流程。
- `EvidenceLoadFail`, `GuestLimits`, `Disclaimer`, `NewVersionAlert`, `UnassessableReport` 接入真实入口。

不在本轨做:
- 真实 WxPay v3 签名、证书、回调验签。
- Apple IAP。
- 退款。

## 4. 详细数据流

### 4.1 全面检测

```text
home.startFull
  -> POST /assessments { mode: "full" }
  -> assessmentStore.setAssessment
  -> collect
  -> slot shoot/upload
  -> capture or album
  -> imagePipeline.uploadOne(known slot or unknown slot)
  -> collect submit
  -> POST /assessments/{id}/submit
  -> measuring polling
  -> report
```

关键异常:
- `402 QUOTA_EXCEEDED` -> `QuotaExhausted`。
- `422 QUALITY_REJECTED` from submit -> `QualityReject` with `reshoot_hint`。
- `422 MIN_EVIDENCE_UNMET` -> `ReshootList`。
- `429 RATE_LIMITED` / `CONCURRENT_LIMIT_EXCEEDED` -> `RateLimited`。
- `500` / `VLM_UNAVAILABLE` -> `ServiceDown`。

### 4.2 随手上传 / 局部评测

```text
home.startUpload
  -> navigate upload
upload.chooseImages
  -> POST /assessments { mode: "partial" } if no assessment yet
  -> for each file:
       uploadCredential -> uploadToOss -> detectSlot(objectKey)
       if requires_user_confirmation or slot == UNKNOWN:
         open LowConfAngle / slot picker
         user confirms slot -> registerImage
         user removes image -> do not register, do not write store
       else:
         registerImage
       qualityCheck(imageId)
  -> render detected slots and unlocked dimensions
upload.submit
  -> POST /assessments/{id}/submit
  -> measuring
  -> report partial/full/unauthentic by response
```

关键要求:
- `upload` 页不再直接 `create(partial) -> report`。
- 未知图位必须进入 `LowConfAngle` 或等价手动确认流程, 且确认前不得写入 `filledSlots`, 不得参与 submit 最小证据集。
- `imagePipeline.uploadOne` 需要支持“先 detect、后 register”的低置信分支。若调用方选择“待确认登记”模式, register 结果也不得写入 `filledSlots` 或 `selected_for_measurement=true`, 直到用户确认 slot。
- L1 `passed=false` 只展示非阻塞 hint, 不删除图片, 不阻止提交按钮出现。
- submit 后由后端决定 full/partial/blocked 状态。

### 4.3 首页最近检测

```text
App.useLaunch
  -> POST /auth/anonymous if needed
  -> GET /quota
home.useEffect
  -> GET /me
  -> recent_assessments -> render recent list
  -> fallback GET /assessments if /me lacks recent_assessments
```

首页不得再依赖静态 `RECENT` 作为默认数据。接口失败时可以显示空态, 但不能展示假历史。

### 4.4 图片删改

```text
collect filled slot tap "添加/更多"
  -> open ImgSlotAction
  -> replace: choose/capture -> uploadOne(slot)
  -> delete: DELETE /assessments/{id}/images/{imageId}
  -> update assessmentStore imagesBySlot / filledSlots
```

MVP 只维护每个 slot 最新图片。删除最新图片后, 若本地没有该 slot 其他图片, 从 `filledSlots` 移除。

### 4.5 测量状态机

`GET /assessments/{id}/status` 的 `state` 映射:

| state | 前端承载 |
|---|---|
| `QUEUED` | measuring 页队列文案; 长等待可打开 `Queued` |
| `QUALITY_GATE` | measuring 页“正在质检” |
| `MEASURING` | measuring 页“逐项测量” |
| `AGGREGATING` | measuring 页“生成报告” |
| `BLOCKED_RESHOOT` | `ReshootList` 或跳 `reshoot` |
| `BLOCKED_AUTHENTICITY` | report 页 `ReportUnauthentic` |
| `FAILED` | `AnalysisFail` |
| timeout | `Timeout` |
| 5xx / VLM unavailable | `ServiceDown` |

### 4.6 支付购买

```text
QuotaExhausted.onUpgrade or profile.buy
  -> GET /products
  -> open PurchasePackage(products)
  -> POST /orders { product_id, channel: "wechat" }
  -> requestWechatPayment(order.pay_params)
  -> local/test/mock: POST /payments/callback/wechat with mock success payload
  -> GET /quota
  -> authStore.setQuota
  -> open PaymentResult
```

mock 支付约定:
- 前端仍调用 `Taro.requestPayment` adapter。
- 测试环境可 mock `requestWechatPayment` resolve。
- 支付成功后余额变化必须由后端入账触发。现有后端入账入口是 `POST /payments/callback/{channel}`, 因此 local/test/mock 成功流必须显式调用 mock callback 或由测试 harness 触发 callback; 不能只在前端 resolve 后直接 `GET /quota`。
- 生产 profile 不允许前端伪造支付成功入账。真实支付必须等待真实渠道回调或后端可信确认。
- 若后端 `MockPaymentClient` 的支付参数不满足微信真机格式, 前端测试只验证 adapter 被调用和配额刷新, 真机支付接二期真实 WxPay。

## 5. 后端规则化设计

### 5.1 SlotDetectionService

职责:
- 根据 object key、可选注册 slot、简单命名规则输出稳定识别结果。
- 为 `local/test/mock` profile 保留 `object_key` 显式 slot 识别。
- 对无法识别的文件返回低置信, 交给前端手动确认。

输出:
```json
{
  "slot": "OVERALL | CORNER | HARDWARE | SECTION | DRAINAGE | SEAL | UNKNOWN",
  "confidence": 0.0,
  "alternatives": [],
  "requires_user_confirmation": true
}
```

profile 规则:
- `local/test/mock`: object key 含合法 slot 代码 -> 返回对应 slot, `confidence=0.92`, `requires_user_confirmation=false`。object key 含 `unknown` / 无 slot 线索 -> 返回 `UNKNOWN`, `confidence=0.4`, `requires_user_confirmation=true`。
- `local/test/mock`: 这些规则只能用于构造可重复 fixture, 不能作为“图中确有该图位”的真实证据。
- `prod` / 非 mock profile: 不使用 object key 推断真实图位。若 CV/VLM slot classifier 可用, 使用其结果; 若不可用, 返回 `UNKNOWN`, `confidence=0.0`, `requires_user_confirmation=true`。用户确认前不得自动参与测量。
- 若请求来自 `registerImage` 且 body 已传 slot, 标 `SLOT_CONFIRMED`, 但真实 profile 仍需后续质量/真实性链路兜底, 不能把用户手动 slot 当成可评分证据本身。

### 5.2 ImageQualityService

职责:
- 给 L1 和 L2 使用同一套确定性质量判断。
- 更新图片质量状态。
- 生成前端可展示的 hint 和 failed checks。

输入:
- `AssessmentImage` 或 `imageId`。
- `objectKey`。
- 可选 content type / size 元数据。

规则:
- `local/test/mock`: object key 含 `blur` / `blurry` -> `BLURRY`, `passed=false`, hint “照片偏糊, 建议重拍”。
- `local/test/mock`: object key 含 `dark` / `underexposed` -> `UNDEREXPOSED`, `passed=false`, hint “光线偏暗, 建议补光后重拍”。
- `local/test/mock`: object key 含 `occluded` -> `OCCLUDED`, `passed=false`, hint “主体被遮挡, 请露出完整窗体”。
- `local/test/mock`: object key 含 `nonwindow` -> `SUBJECT_MISSING`, `passed=false`, hint “未识别到系统窗主体”。
- `local/test/mock`: 其他 fixture -> `passed=true`, `failed_checks=[]`, hint “质量通过”。
- `prod` / 非 mock profile: 不使用 object key 判定质量通过。若 CV 质量服务可用, 使用 CV 结果; 若不可用, 返回 `passed=false`, `failed_checks=[]`, hint “图片质量暂无法核验, 请稍后重试”, 并阻止 L2 submit 自动进入测量。
- 不新增 `QualityCheckEnum` 值表达“未核验”。`failed_checks` 只放契约已有枚举; 未核验用 `passed=false + failed_checks=[] + hint` 表达, 后端内部可用 quality status 区分。

这些规则是 MVP 可联调替代, 不是最终 CV 判定。后续可把实现替换为 CV 服务, 但前端和契约不变。核心限制是: fixture 规则不能进入真实评测证据链。

### 5.3 L1 与 L2 分层

L1:
- endpoint: `POST /images/{id}/quality-check`。
- 返回 200。
- 即使 `passed=false`, 前端也只显示非阻塞提示。
- 更新 `assessment_image.quality_status` 为 `QUALITY_PASSED` 或 `QUALITY_REJECTED`。

L2:
- endpoint: `POST /assessments/{id}/submit`。
- 若所有可用图片都不达标, 或必拍图位质量拒绝导致最小证据集不满足, 返回 `422 QUALITY_REJECTED`。
- 响应包含 `reshoot_hint`。
- 不扣配额或释放预占配额。
- 未确认 slot、`UNKNOWN` slot、quality 未通过或未核验图片不得计入最小证据集。

## 6. 前端边缘态触发矩阵

| 组件 | 当前状态 | 本轮触发点 |
|---|---|---|
| `LoginSheet` | 全局错误可打开 | 保留微信登录入口; 不做手机号 UI |
| `QuotaExhausted` | 402 可打开 | `onUpgrade` 进入购买流程 |
| `QualityReject` | submit 可打开 | 携带 `reshoot_hint`, 跳补拍 |
| `AnalysisFail` | FAILED 可打开 | 保留, 补 retry 行为 |
| `Timeout` | 未完整触发 | polling 超时触发 |
| `ServiceDown` | 5xx 可打开 | VLM/CV 不可用触发 |
| `ShareSheet` | report 分享可打开 | 保留 |
| `DeleteConfirm` / `DeletePrivacy` | history 已接 | 保留 |
| `ImgSlotAction` | 组件存在 | collect 已填槽位替换/删除 |
| `LowConfAngle` | 组件存在 | detectSlot 低置信触发 |
| `ReshootList` | MIN_EVIDENCE 可打开 | 传业务 `onReshootAll` |
| `Queued` | 组件存在 | status `QUEUED` 长等待触发 |
| `StateResume` | 组件存在 | 进入已有进行中任务触发 |
| `UnassessableReport` | 组件存在 | 全维度弃权或 report_type 对应触发 |
| `NewVersionAlert` | 组件存在 | resubmit 返回新增维度触发 |
| `PurchasePackage` | 组件存在 | quota/profile 购买入口触发 |
| `PaymentResult` | 组件存在 | mock 支付成功触发 |
| `GuestLimits` | 组件存在 | 设备态访问同步/付费权益触发 |
| `Disclaimer` | 组件存在 | 采集说明/报告免责声明入口触发 |
| `MultiWindowWarn` | 组件存在 | 多图疑似非同窗时触发; 可先由后端 reason code 或前端 mock 规则触发 |
| `MultiPickBest` | 组件存在 | 本轮不主动触发 |

## 7. 契约影响

优先不改 `contracts/openapi.yaml`。当前契约已覆盖主要端点:
- `GET /me`
- `GET /quota`
- `GET /upload-credential`
- `POST /assessments`
- `POST /assessments/{id}/images`
- `DELETE /assessments/{id}/images/{imageId}`
- `POST /images:detect-slot`
- `POST /images/{id}/quality-check`
- `POST /assessments/{id}/submit`
- `GET /assessments/{id}/status`
- `GET /assessments/{id}/report`
- `GET /assessments`
- `GET /assessments:stats`
- `PATCH /assessments/{id}`
- `DELETE /assessments/{id}`
- `POST /assessments/{id}/report:share`
- `GET /products`
- `POST /orders`

本轮不是默认新增字段, 而是先核对 schema 与前后端类型是否一致。重点核对:
- `QUALITY_REJECTED` 的 `reshoot_hint` 响应结构是否与前端 `QualityReject` / `ReshootList` 所需字段一致。
- quality check 的 `passed`, `failed_checks[]`, `hint` 是否与 `ImageQualityService` 返回类型一致。
- resubmit 的 `newly_unlocked_dimensions[]` 是否与 `NewVersionAlert` 所需字段一致。
- order 的 `pay_params` 是否能被 `requestWechatPayment` adapter 或 mock 支付测试消费。
- `ImageRegistrationVO.slot` nullable 时, 前端不得把 null/UNKNOWN 写入 `filledSlots`。

若核对发现 schema 缺字段或字段语义不一致, 必须先改 `contracts/openapi.yaml`, 再改前后端。

## 8. 测试策略

### 8.1 前端 Jest

覆盖:
- `upload` 页真实链路: choose images, create partial assessment, uploadOne, submit, navigate measuring。
- `home` 页最近检测: `GET /me` 成功渲染、失败空态。
- `collect` 图片删改: `ImgSlotAction`, replace, delete image, store 更新。
- `measuring` 状态映射: queued, failed, timeout, service error。
- `profile` / `QuotaExhausted` 购买流程: products, order, payment adapter, quota refresh, PaymentResult。
- `report` / `reshoot`: NewVersionAlert, EvidenceLoadFail, UnassessableReport。

### 8.2 后端 JUnit / IT

覆盖:
- `POST /images:detect-slot`: known slot, unknown slot, confidence, requires confirmation。
- `POST /images:detect-slot`: prod profile 不得从 object key 自动确认 slot; CV/VLM 不可用时返回 UNKNOWN 待确认。
- `POST /images/{id}/quality-check`: pass/fail, image quality status update。
- `POST /images/{id}/quality-check`: prod profile 不得从 object key 自动通过; CV 不可用时返回 `passed=false`, `failed_checks=[]`, 明确未核验 hint。
- `POST /assessments/{id}/submit`: L2 quality rejected with reshoot hint, min evidence unmet, quota reservation not confirmed on rejected。
- `POST /orders`: product order + mock pay params。
- mock payment success flow calls `/payments/callback/wechat` or test harness equivalent before quota refresh.
- payment callback idempotency remains covered by existing billing tests。

### 8.3 构建验证

前端:
```bash
cd apps/miniapp
npm test
npm run build:weapp
```

后端:
```bash
cd services/api
mvn test
```

契约:
```bash
cd contracts
npm run lint
npm test
```

## 9. 计划拆分

写三份实现计划:

1. `docs/superpowers/plans/2026-06-15-p0p1-frontend-flow-track.md`
   - 负责用户可见主流程和边缘态触发。
   - 可独立以 Jest + build 验收。

2. `docs/superpowers/plans/2026-06-15-p0p1-backend-quality-slot-track.md`
   - 负责后端槽位/质检规则化与 submit L2 打回。
   - 可独立以 JUnit/IT 验收。

3. `docs/superpowers/plans/2026-06-15-p0p1-billing-edge-track.md`
   - 负责购买/支付 mock 前端闭环和配额刷新。
   - 可依赖现有后端 billing 端点, 必要时补前端 API wrapper 与测试。

推荐执行顺序:
1. 后端槽位/质检规则化。
2. 前端主流程补齐。
3. 支付与边缘态闭环。

理由: upload/capture/collect 的真实体验依赖后端能返回稳定 `detectSlot` 和 `qualityCheck` 结果; 支付闭环相对独立, 可放到第三轨。

## 10. 风险与约束

- 当前工作区可能包含本地生成物: `.swc`, `project.private.config.json`, `.design-canvas.state.json`, `.thumbnail`。这些不纳入计划提交。
- 微信真机支付不可用时, 前端测试只验证 adapter 调用和 mock 成功流。
- mock 成功流必须包含后端入账动作。没有 callback 或测试 profile confirm endpoint 时, 不允许把 `requestWechatPayment` resolve 当作支付完成验收。
- `MultiWindowWarn` 的真实判断依赖后端 reason code 或图像一致性判断。本轮可先以可测试规则触发, 不宣称具备真实反作弊能力。
- L1 质检规则化不是最终 CV 质量判断, 但必须保证契约和 UI 行为正确。
- object key fixture 规则必须被 profile 隔离。真实 profile 下不能用文件名决定图位、质量通过或是否可进入测量。
- 首页最近检测如果 `/me` 未返回 `recent_assessments`, 前端可 fallback 到 `GET /assessments`。

## 11. 自查结果

- 范围覆盖用户要求的 P0/P1 缺口, 并明确排除手机号验证码 UI。
- 三个实现计划相互独立, 每个都可单独测试和提交。
- 没有要求一次性接入真实微信支付、真实视觉识别或真实反作弊。
- 已明确 mock 支付必须通过后端 callback/测试确认入账, 不能只靠前端 resolve 刷新配额。
- 已明确 object key 规则只允许 local/test/mock profile, 真实 profile 不得自动确认图位或质量通过。
- 已明确 UNKNOWN/低置信图位确认前不写入 `filledSlots`, 不参与最小证据集。
- 没有和既有 MVP 决策冲突: `MultiPickBest` 仍延后, 同槽位覆盖最新图。
- 契约优先原则保留: 先核对既有 schema 与前后端类型一致性; 若实现发现字段缺失或语义不一致, 先改 `contracts/openapi.yaml`。

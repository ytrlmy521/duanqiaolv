# 前端真实流程接线设计文档

> 日期: 2026-06-14 | 能力域: 前端 10 屏 + PRD §2.3 异常状态映射 + 后端契约接线 | 状态: 已实现并合入 main（`ae518c6`，对应实现计划 `docs/superpowers/plans/2026-06-14-frontend-wiring-track.md`）
> 真值源: `窗鉴-PRD-功能需求文档.md`, `contracts/openapi.yaml`, `apps/miniapp/src/components/edge/*`, `untitled/project/窗鉴 UI Design.html`

## 1. 背景与范围

当前 Taro 小程序的主链路骨架已经跑通: 启动设备态、首页创建评测、采集/上传、测量轮询、报告三态、历史记录与补拍入口均已存在。设计稿中的 29 个弹窗/边缘态组件也已经实现, 但大部分只在 `dev-catalog` 预览页里展示, 尚未接入真实业务流程。

本设计只覆盖前端接线, 不改变后端契约、不改评分逻辑、不引入真实 OSS/支付/VLM 能力。验证目标是面向契约与 Prism mock, 用 Jest 覆盖关键触发路径。

## 2. 已确认决策

1. 本次产出边界: 完整接线设计文档 + 可执行实现计划。
2. 弹窗/边缘态挂载架构: 全局弹窗管理器。
3. 拍摄/采集/补拍取图流程: 逐槽位引导拍摄。
4. 后端验证目标: 面向契约 + Prism mock 验证。
5. 历史页重命名/删除入口: 卡片右侧增加“更多”按钮。
6. `MultiPickBest` 不纳入 MVP, 同一槽位多次取图时直接覆盖最新一张。

## 3. 当前缺口

| 区域 | 现状 | 缺口 |
|---|---|---|
| capture 拍摄页 | 页面 UI 已有 | 快门、相册、关闭、翻转、槽位切换缺真实事件; 质检 toast 不接真实质检 |
| collect 采集页槽位 | 槽位卡片展示已存在 | 拍摄/上传 chip 未触发取图; 缺 uploadCredential -> OSS -> registerImage 完整链路 |
| 29 个弹窗/边缘态 | 组件已在 `components/edge` | 未挂载到真实业务流 |
| 错误码映射 | `ApiError` 仅抛出 | 缺 401/402/409/422/429/500 到弹窗或页面态的统一分流 |
| 次要动作 | 分享、历史、支付 API 已有部分封装 | 分享、重命名、删除、购买、支付、低置信确认等动作未完整接线 |

## 4. 全局弹窗架构

新增 `src/store/overlayStore.ts` 存放弹窗栈:

```ts
type OverlayKind = "LoginSheet" | "QuotaExhausted" | "QualityReject" | "...";

interface OverlayEntry {
  kind: OverlayKind;
  props?: Record<string, unknown>;
  dismissible?: boolean;
}

interface OverlayState {
  stack: OverlayEntry[];
  open: (kind: OverlayKind, props?: Record<string, unknown>, options?: { dismissible?: boolean }) => void;
  close: () => void;
  closeAll: () => void;
}
```

选择“栈”而不是单值, 是为了支持配额弹层上继续打开购买弹层、支付结果弹层等叠层流程。

新增 `src/components/OverlayHost/index.tsx` 作为根级统一渲染器:

- 读取 `overlayStore.stack` 的最顶层 entry。
- 使用 `overlayRegistry` 做 `kind -> adapter` 映射。registry 不是裸组件表, 而是一层薄适配器, 把各组件已有的关闭语义 props 映射到 `overlay.close`。例如 `LoginSheet.onGuest -> close`, `RateLimited.onOk -> close`, `DeleteConfirm.onCancel -> close`。各组件真实回调名以 `components/edge/*.tsx` 的 export 签名为准, 实现前必须核对(见实现计划 Task 2 Step 0 的核对表)。
- `OverlayHost` 不套全屏遮罩(backdrop)。现有 edge 组件分为 Sheet 形态(自带 scrim)和 StateScreen/全屏态(自带完整全屏外壳); 再叠一层全屏遮罩会导致 Sheet 双层变暗、全屏态遮罩点不到。
- 关键约束: `Sheet` 外壳的 scrim 本身没有点击关闭逻辑, 因此弹窗关闭只能靠组件内部按钮; 但 `MultiWindowWarn`(无 props)、`PurchasePackage`(仅 `onBuy`)、`ReshootList`(仅 `onReshootAll`) 等组件没有任何「取消/关闭」按钮, 一旦弹出就无法关闭。为统一兜底, `OverlayHost` 在组件之上渲染一个**轻量浮动关闭角标**(绝对定位的右上角 ✕, 非全屏遮罩), 保证每个 overlay 都有关闭出口, 同时不破坏 Sheet/全屏态的视觉。
- `dismissible === false` 时不渲染该关闭角标, 用于强制升级(`NewVersionAlert` 等)状态; 此类弹窗的关闭只能由内部业务按钮或 `closeAll`/替换栈驱动。
- `ReshootList.onReshootAll` 是「去补拍」的正向业务动作, **不可**被 registry 默认映射成 `close`; 它的业务回调应由调用方通过 `props` 传入, 关闭走浮动角标。

`app.tsx` 引入 `<OverlayHost />`, 必须保留现有 `Taro.useLaunch` 启动引导逻辑, 只在 return 里增加 `{children}<OverlayHost />`。启动引导负责匿名设备态和配额初始化, 不能被示例片段覆盖。

## 5. 全局错误码映射

`api/http.ts` 保持 `ApiError` 抛出语义, 但在抛出前按错误类型分流。能无上下文处理的错误由拦截器自动打开弹窗; 依赖当前页面上下文、跳转或业务数据的错误继续 throw, 由页面手动处理。

| HTTP / code | 弹窗或页面态 | 触发方式 | 数据与后续动作 |
|---|---|---|---|
| 401 `LOGIN_REQUIRED` | `LoginSheet` | 自动 | `onWechatLogin` 登录, `onGuest` 关闭 |
| 401 `TOKEN_EXPIRED` | 无弹窗 | 自动 | 静默 refresh 后重放请求; MVP 若 refresh 未实现则退化为 `LoginSheet` |
| 402 `QUOTA_EXCEEDED` | `QuotaExhausted` | 自动 | `recommended_action`; `onBuy` 叠加 `PurchasePackage` |
| 409 `AUTHENTICITY_FAILED` | `ReportUnauthentic` | 手动 | 报告页三态分发, 不弹层 |
| 409 `IDEMPOTENT_CONFLICT` | 无弹窗 | 手动 | 复用既有 `assessment_id`, 跳已有任务 |
| 422 `QUALITY_REJECTED` | `QualityReject` | 手动 | 携带 `reshoot_hint`, `onRetry` 回到对应 slot |
| 422 `MIN_EVIDENCE_UNMET` | `ReshootList` | 手动 | 展示缺失必拍图位, 引导补拍或转局部 |
| 429 `RATE_LIMITED` | `RateLimited` | 自动 | 按响应或默认值展示退避秒数 |
| 429 `CONCURRENT_LIMIT_EXCEEDED` | `RateLimited` | 自动 | 文案变体:“有任务进行中” |
| 429 `UPLOAD_LIMIT_EXCEEDED` | `UploadFail` 或 toast | 自动 | 提示精简图片 |
| 429 `SMS_RATE_LIMITED` | 登录弹层内部倒计时 | 手动 | 验证码按钮倒计时 |
| 500 `INTERNAL` / `VLM_UNAVAILABLE` | `ServiceDown` | 自动 | 可重试, 不扣配额 |

测量轮询中的 `state === "FAILED"` 不是 HTTP 错误, 由 `pages/measuring` 单独打开 `AnalysisFail` 或 `Timeout`。

## 6. 取图与上传管线

新增 `src/services/imagePipeline.ts`, 统一服务采集槽位拍摄、采集槽位上传、补拍三种入口。

```text
uploadOne(assessmentId, localPath, slot?)
  -> assessmentApi.uploadCredential()
  -> uploadToOss(credential, localPath)
  -> uploadApi.detectSlot(objectKey)    // 仅 slot 未知时需要
  -> LowConfAngle                       // 仅低置信图位需要用户确认
  -> assessmentApi.registerImage(assessmentId, objectKey, slot)
  -> imageApi.qualityCheck(imageId)
  -> read { passed, hint, failed_checks }
  -> assessmentStore.addSlot(slot)
  -> return { slot, objectKey, imageId, quality }
```

拍摄入口已知 slot, 跳过 `detectSlot`。上传入口 slot 未知, 先检测图位; 低置信时打开 `LowConfAngle`, 用户确认后继续登记。`quality-check` 端点当前未封装, 需要在 `api/services.ts` 新增 `imageApi.qualityCheck(imageId)` 并调用契约路径 `POST /images/{id}/quality-check`。

`/images/{id}/quality-check` 是 L1 即时质检, 返回 200 + `passed:boolean`。它不是提交时的 422 错误, 不应由 `http.ts` 抛出 `QUALITY_REJECTED`, 也不应打开 `QualityReject` 全屏弹层。拍摄页读取 `passed:false` 时, 只把 `hint` 喂给页面现有的非阻塞提示; 快门保持可用。`QualityReject` 全屏暗态只用于 `/submit` 返回的 L2 `422 QUALITY_REJECTED`。

同一槽位重复取图时, MVP 直接以最新图片覆盖展示状态, 不打开 `MultiPickBest`。

## 7. 页面触发矩阵

| 页面/区域 | 交互 | 动作 | 目标 |
|---|---|---|---|
| 首页 | 开始完整检测 | `assessmentApi.create("full")` | `navigateTo(/pages/collect/index)` |
| 首页 | 相册上传 | `assessmentApi.create("partial")` | `navigateTo(/pages/upload/index)` |
| 首页 | 全部记录 | 读取历史 | `navigateTo(/pages/history/index)` |
| collect | 槽位拍摄 | `navigateTo(capture?slot=...)` | 逐槽位拍摄 |
| collect | 槽位上传 | `chooseImage` + `imagePipeline.uploadOne` | 低置信弹 `LowConfAngle`, L1 失败只显示非阻塞 hint |
| collect | 提交测量 | `assessmentApi.submit` | 成功 `navigateTo(measuring?id=...)`; L2 `QUALITY_REJECTED` 打开 `QualityReject` |
| capture | 快门 | `takePhoto` + `imagePipeline.uploadOne(knownSlot)` | 成功缩略图 + 点亮 slot; L1 失败只更新页面 hint |
| capture | 相册 | `chooseImage` + `imagePipeline.uploadOne(knownSlot)` | 留在本页继续; L1 失败只更新页面 hint |
| capture | 关闭 | `navigateBack` | 回 collect |
| capture | 翻转 | camera adapter 切换前/后置 | 留在本页 |
| measuring | 轮询 ready | `useAssessmentPolling` | `redirectTo(report?id=...)` |
| measuring | 轮询 failed | 打开 `AnalysisFail` / `Timeout` | 重试或返回 |
| report | 分享 | `reportApi.share` | `ShareSheet` |
| report | 补拍 | `completionApi.missingSlots` | `navigateTo(reshoot?id=...)` |
| report | 证据项 | 传 dimension/metric | `navigateTo(report-detail)` |
| history | 卡片点击 | 打开报告 | `navigateTo(report?id=...)` |
| history | 更多按钮 | 打开操作菜单 | `RenameRecord` / `DeleteConfirm` |
| history | 重命名确认 | `historyApi.rename` | 刷新列表 |
| history | 删除确认 | `historyApi.remove` | `DeletePrivacy`, 刷新列表 |
| reshoot | 一键补拍 | 建立 `reshootQueue` | 逐个 `navigateTo(capture?slot=&mode=reshoot)` |
| reshoot | 全部补齐 | `completionApi.resubmit` | `redirectTo(measuring?id=...)` |

## 8. 次要动作接线

| 场景 | 触发链 |
|---|---|
| 分享 | 报告页分享键 -> `reportApi.share(id)` -> `ShareSheet(url, 海报/链接/小程序码)` |
| 重命名 | 历史更多按钮 -> `RenameRecord(label)` -> `historyApi.rename` -> 刷新 |
| 删除 | 历史更多按钮 -> `DeleteConfirm` -> `historyApi.remove` -> `DeletePrivacy` -> 刷新 |
| 购买次数包 | `QuotaExhausted.onBuy` 或我的入口 -> `PurchasePackage` -> 下单 -> `requestWechatPayment` -> `PaymentResult` |
| 登录 | `LoginSheet.onWechatLogin` -> 登录换 token -> `setSession` -> 必要时 `DataMigration` |
| 低置信改图位 | `detectSlot` 低置信 -> `LowConfAngle` -> 确认 slot 后继续 `registerImage` |
| 游客限制 | 游客态入口 -> `GuestLimits` -> 去登录打开 `LoginSheet` |
| 免责声明 | 采集/拍摄说明、报告底部 -> `Disclaimer` |

## 9. 测试策略

全部用 Jest + 现有 Taro mock, 不依赖真后端。

1. `overlayStore` 单测: `open` / `close` / `closeAll` / 栈叠层。
2. `OverlayHost` 单测: 按 kind 渲染 registry adapter, 验证组件内部关闭按钮会调用 `overlay.close`; 并验证无自闭出口组件(如 `PurchasePackage`)可经浮动关闭角标关闭, `dismissible:false` 时不渲染角标。
3. `http.ts` 单测: mock `Taro.request`, 覆盖自动弹窗与手动 throw 的错误码分流。
4. `imagePipeline` 单测: 覆盖成功上传、OSS 失败、register 后调用 `qualityCheck(imageId)`、L1 `passed:false` 返回 hint、低置信确认、slot 已知跳过检测。
5. 页面接线单测: capture / collect / history / report / reshoot 的关键点击与跳转。

验证命令:

```bash
cd apps/miniapp
npm test
npm run build:weapp
```

## 10. MVP 边界

- `MultiPickBest` 延后, 同槽位直接覆盖最新图片。
- 真实支付资金链路延后, 本阶段只接前端调用和弹窗流。
- `TOKEN_EXPIRED` 的静默 refresh 以现有 auth 能力为准; 若后端 refresh 契约未落地, 前端先降级为登录弹窗。
- OSS、相机、支付均通过现有 adapter 接口接线, 不在页面内直接调用平台 API。
- 当前前端 `UploadCredential` 是 `upload_url/object_key` 简化类型, 能覆盖 Prism mock; 真实 OSS 的 host/policy/signature 等字段属于外部依赖落地范围。

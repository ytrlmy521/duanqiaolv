# 窗鉴 MVP 后端接入缺口评审

日期: 2026-06-12
范围: MVP
组织方式: 后端接入法
关联文档:
- `窗鉴-PRD-功能需求文档.md`
- `系统窗AI自动评分系统-技术方案.md`
- `untitled/project/窗鉴 UI Design.html`

## 1. 结论

本评审文档作为独立补充文档新增,不直接改写原 PRD。原 PRD 继续作为需求源文档,本文件用于沉淀 MVP 后端接入缺口、UI 状态缺口和模型 Prompt 契约缺口。等 Claude Design 完成 UI 补稿且本评审结论确认后,再把确定项回填到 PRD 对应章节和附录。

现有 10 个 UI 画板已经覆盖消费者主链路:
- 首页 / 入口
- 6 角度采集
- 拍摄取景
- 测量分析中
- 随手上传
- 局部评测报告
- 完整报告
- 逐项证据
- 检测记录
- 补全检测

MVP 仍需补齐的核心不是更多主流程页面,而是服务端接入时必然出现的边界状态:
- 账号与配额拦截
- 提交前质检硬打回
- 真实性失败不出分
- 评测失败与重试
- Prompt Pack v0.1 与输出 JSON Schema
- 报告分享/导出、删除确认与隐私清理反馈

## 2. MVP 评审原则

### 2.1 只纳入 MVP

本次不展开二期和长期能力。以下内容本轮仅保留接口或字段预留,不要求 UI 完整设计:
- 盗图比对
- AIGC 伪造识别
- 专家标注后台
- 锚点图库运营后台
- 多模型集成后台
- 复杂会员体系与营销活动
- 历史报告版本对用户可见

### 2.2 不改变核心铁律

所有缺口补齐都必须服务于一句话:

> 绝不评测证据中看不到的东西。

因此,质量失败、真实性失败、证据不足、Prompt 输出不合格时,产品行为必须是打回、弃权、锁定或失败重试,不能给低分伪装成结论。

### 2.3 UI 与后端状态一一对应

MVP 不需要把所有算法细节展示给用户,但每个后端状态必须有明确前端承载:
- 继续等待
- 需要补拍
- 可以重试
- 无法鉴定
- 配额不足
- 只出局部报告
- 可补全解锁

## 3. 能力域缺口清单

### 3.1 用户与鉴权

MVP 必须程度: 必须。

现有 UI 覆盖:
- 首页有品牌入口、拍照检测、相册上传、最近检测。
- 历史页有记录列表和统计。
- 现有画板没有展示设备态、登录态、免费次数、配额不足。

缺失 UI / 状态:
- 设备态提示: 未登录也可试用,但跨端同步和付费权益需登录。
- 登录弹窗: 手机号验证码登录、微信登录入口。
- 登录后数据迁移提示: 当前设备检测记录已同步到账号。
- 配额展示: 首页或提交前展示本月免费剩余次数。
- 配额不足拦截: 发起评测时余额不足,引导购买或登录。

后端接入缺口:
- `GET /me` 需要返回:
  - `subject_type`: `device | user`
  - `device_user_id`
  - `user_id`
  - `phone_masked`
  - `wechat_bound`
  - `quota.free_remaining`
  - `quota.paid_balance`
  - `quota.free_reset_at`
  - `recent_assessments[]`
- 401 需要拆分:
  - `LOGIN_REQUIRED`
  - `TOKEN_EXPIRED`
- 402 需要明确:
  - `QUOTA_EXCEEDED`
  - `quota_snapshot`
  - `recommended_action`: `login | purchase | wait_reset`

建议动作:
- 新增一个全局账号/配额弹层,供首页、提交测量、报告解锁复用。
- 原 PRD 第 3 章保留主体逻辑,新增“前端状态映射表”。

### 3.2 采集与上传

MVP 必须程度: 必须。

现有 UI 覆盖:
- 6 角度采集已覆盖必拍/可选图位。
- 拍摄取景已覆盖实时非阻塞提示。
- 随手上传已覆盖自动识别角度和可评维度列表。
- 补全检测已覆盖缺失图位与可解锁维度。

缺失 UI / 状态:
- OSS 上传失败。
- 图片上传中/质检中/识别中状态。
- 自动识别低置信时的手动改图位。
- 同图位多图择优结果说明。
- 删除/替换图片确认。

后端接入缺口:
- `GET /upload-credential` 需要明确:
  - `object_key`
  - `upload_url` 或 STS 临时凭证字段
  - `expires_at`
  - `max_size_bytes`
  - `allowed_content_types[]`
- `POST /assessments/{id}/images` 需要返回:
  - `image_id`
  - `slot`
  - `upload_status`
  - `quality_status`
  - `detect_slot_status`
  - `selected_for_measurement`
- `POST /images:detect-slot` 需要返回:
  - `slot`
  - `confidence`
  - `alternatives[]`
  - `requires_user_confirmation`
- 建议统一图片状态:
  - `UPLOADING`
  - `UPLOADED`
  - `QUALITY_PENDING`
  - `QUALITY_PASSED`
  - `QUALITY_REJECTED`
  - `SLOT_DETECTING`
  - `SLOT_CONFIRMED`
  - `SLOT_LOW_CONFIDENCE`
  - `DELETED`

建议动作:
- Claude Design 补稿时优先补“图片状态 chip”规范。
- PRD 第 4 章补充图片生命周期状态枚举。

### 3.3 质量门控与真实性

MVP 必须程度: 必须。

现有 UI 覆盖:
- 拍摄取景页覆盖 L1 非阻塞提示。
- 逐项证据页能展示局部证据框。
- 当前没有 L2 硬打回页。
- 当前没有真实性失败报告态。

缺失 UI / 状态:
- 提交前质检拦截页: 哪个图位失败、失败原因、重拍 CTA。
- 单图质量详情: 模糊、曝光、遮挡、主体缺失、分辨率不足。
- 多图非同窗提示: 颜色/纹理/光照不一致。
- 真实性失败页: 疑似渲染图/非实物图,不出分。

后端接入缺口:
- `QUALITY_REJECTED` 响应需要包含:
  - `assessment_id`
  - `blocked_slots[]`
  - `image_id`
  - `slot`
  - `failed_checks[]`
  - `reshoot_hint`
  - `can_retry`
- `AUTHENTICITY_FAILED` 响应需要包含:
  - `verdict`: `suspected_render | suspected_stolen | uncertain`
  - `confidence`
  - `reason_codes[]`
  - `consumer_message`
  - `charged`: `false`
- 质量检查枚举建议:
  - `BLURRY`
  - `UNDEREXPOSED`
  - `OVEREXPOSED`
  - `BACKLIT`
  - `OCCLUDED`
  - `SUBJECT_MISSING`
  - `INCOMPLETE_OBJECT`
  - `RESOLUTION_TOO_LOW`
  - `INCONSISTENT_OBJECT`
  - `SUSPECTED_RENDER`

建议动作:
- 新增“提交前拦截页”,失败不进入测量、不扣配额。
- 新增“无法鉴定真实性”报告态,不显示总分和维度分。

### 3.4 评测编排

MVP 必须程度: 必须。

现有 UI 覆盖:
- 测量分析中页面已表达进度、ETA、维度 chip。
- 当前主要覆盖 `MEASURING` 状态。

缺失 UI / 状态:
- `QUEUED`: 排队中。
- `QUALITY_GATE`: 质检中。
- `AGGREGATING`: 聚合报告中。
- `FAILED`: 可重试失败。
- `BLOCKED_RESHOOT`: 待补拍。
- `BLOCKED_AUTHENTICITY`: 不可鉴定。
- 模型不可用或任务超时。

后端接入缺口:
- `GET /assessments/{id}/status` 需要固化字段:
  - `state`
  - `progress`
  - `eta_seconds`
  - `next_poll_ms`
  - `current_stage`
  - `dimensions[]`
  - `quota_reservation`
  - `result_ready`
  - `failure_reason`
  - `retryable`
- `POST /assessments/{id}/submit` 需要幂等:
  - 重复提交返回同一任务状态。
  - 已完成返回报告引用。
  - 质检失败返回 `QUALITY_REJECTED`。
  - 配额不足返回 `QUOTA_EXCEEDED`。

建议动作:
- 把 Screen4 扩展为“评测状态机组件”,不要只设计测量中。
- PRD 第 6 章补一张状态到 UI 文案映射表。

### 3.5 模型 Prompt 与评分配置

MVP 必须程度: 必须。

现有 UI 覆盖:
- 消费端 UI 不需要展示 Prompt。
- 现有文档只有链式核验逻辑,没有可执行 Prompt Pack。

缺失 UI / 状态:
- 消费端无须新增页面。
- 如果有后台,可后置到管理端。
- MVP PRD 必须新增 Prompt 契约附录,否则服务端无法稳定接入模型。

后端接入缺口:
- 需要 `Prompt Pack v0.1`,至少包含:
  - Pass A: 客观事实提取 Prompt。
  - Pass B: 维度评分 Prompt。
  - Pass C: 证据复核 Prompt。
  - Challenger: 对抗复核 Prompt。
  - Aggregator: 聚合与硬降级规则。
- 每个 Prompt 必须绑定:
  - `prompt_version`
  - `model`
  - `temperature`
  - `input_schema`
  - `output_schema`
  - `forbidden_behavior`
  - `abstain_policy`
- 输出 JSON Schema 必须覆盖:
  - `observations[]`
  - `dimension_scores[]`
  - `evidence_boxes[]`
  - `abstain_reason`
  - `confidence`
  - `challenger_flags[]`
  - `hard_cap_recommendations[]`

建议动作:
- PRD 新增“附录 D. Prompt Pack v0.1”。
- Prompt 与维度判据版本要进入评测任务中间产物,便于回放和漂移排查。

### 3.6 报告与证据

MVP 必须程度: 必须。

现有 UI 覆盖:
- 完整报告已覆盖综合评分、档位、置信、区间说明。
- 局部报告已覆盖总分锁定和已评维度。
- 逐项证据已覆盖证据框、测量值、弃权补拍。

缺失 UI / 状态:
- 不可鉴定报告态。
- 证据图加载失败。
- 报告分享/导出结果。
- 免责声明固定露出。
- 分享链接过期或无权限访问。

后端接入缺口:
- `GET /assessments/{id}/report` 需要明确:
  - `report_type`: `full | partial | unauthentic`
  - `detail`: `summary | full`
  - `overall`
  - `dimensions[]`
  - `completeness`
  - `authenticity`
  - `consumer_summary`
  - `disclaimer`
- `POST /assessments/{id}/report:share` 需要返回:
  - `share_id`
  - `share_url`
  - `expires_at`
  - `permission`
- 每个已评分维度必须至少包含一个 `evidence_box`。

建议动作:
- 保留现有报告骨架。
- 补“不可鉴定报告态”和“分享导出结果态”。
- 将免责声明作为报告响应字段,由服务端统一下发。

### 3.7 历史与补全

MVP 必须程度: 必须。

现有 UI 覆盖:
- 历史列表、统计条、档位筛选已覆盖。
- 补全检测、缺失图位、可解锁维度已覆盖。

缺失 UI / 状态:
- 重命名记录。
- 删除确认。
- 删除后的隐私清理反馈。
- 补全后报告已更新提示。
- 补全重算失败。

后端接入缺口:
- `GET /assessments/{id}/missing-slots` 需要返回:
  - `missing_slots[]`
  - `unlock_dimensions[]`
  - `required_for_overall[]`
  - `optional_improvements[]`
- `POST /assessments/{id}/resubmit` 需要返回:
  - `assessment_id`
  - `report_version`
  - `state`
  - `newly_unlocked_dimensions[]`
  - `charged`
- `DELETE /assessments/{id}` 需要明确:
  - 删除评测记录。
  - 删除关联图片。
  - 删除中间产物。
  - 分享链接失效。

建议动作:
- MVP 只展示最新报告版本。
- 后台保留版本,消费端只提示“报告已更新”。
- 删除确认文案明确“相关图片和报告将一并删除”。

### 3.8 配额计费与防刷

MVP 必须程度: 取决于是否商业化上线。若 MVP 要开放真实 VLM 调用,至少必须有免费次数和限流。

现有 UI 覆盖:
- 基本未覆盖。

缺失 UI / 状态:
- 免费次数展示。
- 免费次数用尽。
- 购买次数包入口。
- 支付成功/失败。
- 限流提示。
- 并发任务过多提示。

后端接入缺口:
- `GET /quota` 需要返回:
  - `free_remaining`
  - `free_reset_at`
  - `paid_balance`
  - `reserved_count`
- 评测扣费需要状态:
  - `reserve`
  - `confirm`
  - `release`
- 限流错误需要区分:
  - `RATE_LIMITED`
  - `CONCURRENT_LIMIT_EXCEEDED`
  - `UPLOAD_LIMIT_EXCEEDED`
  - `SMS_RATE_LIMITED`

建议动作:
- 如果 MVP 是试用版,先只补“免费次数 + 用尽拦截 + 限流提示”。
- 支付购买页可作为商业化 MVP 的单独任务拆出。

## 4. P0 必补项

以下 6 项建议作为 MVP 服务端接入前的 P0:

1. 全局账号/配额弹层。
2. 提交前质检硬打回页。
3. 真实性失败不出分报告态。
4. 评测失败/超时/模型不可用重试态。
5. Prompt Pack v0.1 与模型输出 JSON Schema。
6. 图片状态枚举和图位低置信手动确认。

## 5. P1 建议项

以下 5 项可以在 MVP UI 补稿中加入,但不阻塞后端主链路:

1. 报告分享/导出结果页。
2. 删除确认与隐私清理反馈。
3. 补全后“报告已更新”提示。
4. 证据图加载失败占位。
5. 历史记录重命名。

## 6. 建议回填 PRD 的位置

本评审确认后,建议按以下位置回填原 PRD:

- 第 2 章: 增加“异常状态屏幕映射表”。
- 第 3 章: 增加账号/配额前端状态。
- 第 4 章: 增加图片生命周期状态枚举。
- 第 5 章: 增加质量失败和真实性失败响应结构。
- 第 6 章: 增加状态机到 UI 文案映射。
- 第 7 章: 增加不可鉴定报告态和分享字段。
- 第 8 章: 增加删除隐私清理和补全版本提示。
- 第 9 章: 明确试用版免费次数和限流最低闭环。
- 新增附录 D: Prompt Pack v0.1。

## 7. 自查结果

- 无二期/长期展开内容,仅保留必要预留说明。
- 无未决 `TBD` 项。
- 缺口均绑定到 MVP 后端接入需要的接口、字段、状态或错误码。
- 不直接修改原 PRD,避免评审结论与源需求混杂。
- Prompt 缺口单独列为 MVP P0,后续应进入 PRD 附录。

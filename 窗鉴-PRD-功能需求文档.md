# 窗鉴 · 系统窗 AI 自动评分系统 · 产品需求文档（PRD）

> 版本 v0.2（草稿 · 已回填 MVP 后端接入缺口评审）｜ 范围:铝合金系统窗/门窗 ｜ 场景:ToC 消费者拍照自检
> 配套文档:《铝合金系统窗 AI 自动评分系统 · 技术方案》(下称**《技术方案》**)、《窗鉴 UI Design》(10 屏)、《窗鉴 MVP 后端接入缺口评审》(`docs/superpowers/specs/2026-06-12-mvp-backend-gap-review-design.md`,下称**《评审》**)
> 本文档面向**服务端开发**,目标是把技术方案的评分逻辑与 UI 的交互流程,落成可直接接入的功能需求、接口契约与数据模型。
> v0.2 变更:回填《评审》的 P0/P1 缺口——异常状态屏幕映射、图片生命周期状态枚举、失败响应结构(质检/真实性)、status 字段固化、不可鉴定报告态、删除隐私清理、试用版最低闭环、限流错误细分,新增**附录 D · Prompt Pack v0.1**。标注 `〔评审回填〕`。

---

## 文档约定

- **阶段标注**:每个功能点标注 `[MVP]` / `[二期]` / `[长期]`,对应《技术方案》第 11 章路线图。后端据此排期。
- **接口风格**:通用 REST,与具体客户端解耦(多端共用);鉴权用 Bearer Token;时间统一 ISO-8601 UTC;金额以最小币种单位(分)表示。
- **标识约定**:接口字段、状态码、枚举值用英文标识符;业务说明用中文。
- **待确认标记**:`【待确认】` 表示需产品/业务拍板的开放项,后端可先按给出的默认值预留。

---

## 0. 文档导读与名词表

### 0.1 给谁看哪几章

| 章节 | 内容 | 主要读者 |
|---|---|---|
| 1 | 产品概述、目标、核心铁律、范围 | 所有人 |
| 2 | 用户旅程 + 屏幕↔能力映射 | 产品 / 前端 / QA |
| 3 | 用户与鉴权(免登录设备态 + 登录绑定) | 后端 |
| 4 | 采集与上传(图位 / 随手上传 / 直传) | 后端 / 前端 |
| 5 | 质量门控与反作弊 | 后端 / 算法 |
| 6 | 评测编排(异步状态机 + 多轮核验) | 后端 / 算法 |
| 7 | 报告与证据(完整 / 局部锁定) | 后端 / 前端 |
| 8 | 历史与补全 | 后端 / 前端 |
| 9 | 配额计费与防刷限流 | 后端 / 业务 |
| 10 | 全局非功能需求 | 后端 / 运维 |
| 11 | 状态机与错误码总表 | 后端 / 前端 |
| 附录 A/B/C | API 规格 / 数据模型 / 维度判据 | 后端 |
| 附录 D | Prompt Pack v0.1(Pass A/B/C/Challenger/Aggregator + 输出 Schema) | 后端 / 算法 |

### 0.2 名词表

| 术语 | 含义 |
|---|---|
| **图位 (Slot)** | 一个具有特定拍摄要求的角度,如 `OVERALL` 整窗正面。是「证据」的基本组织单位。详见 4.1。 |
| **维度 (Dimension)** | 一个评分项,如 `D4 拼角工艺`。共 9 个,每个维度依赖一个或多个图位。详见附录 C。 |
| **最小证据集** | 触发某能力所需的最少图位集合。综合总分要求 `OVERALL+CORNER+HARDWARE` 三必选图位齐全。 |
| **弃权 (Abstain)** | 某维度因证据不足而不出分、不计入总分,在报告中标记「待补拍」。核心铁律的体现。 |
| **硬降级 (Hard Cap)** | 结构性硬伤(如拼角错位)触发的总分封顶规则,不被其他高分稀释。 |
| **置信度 (Confidence)** | 每个维度/总分附带的可信等级:高 / 中 / 低。 |
| **区间分** | 对外给出 `min–max` 区间 + 中位数,而非虚假精确的单值。 |
| **全面检测** | 6 图位采集 → 综合总分 + 9 维度的完整流程(对应 UI 流程一)。 |
| **随手上传 / 局部评测** | 上传任意 1–N 张图,系统自动识别角度,只对有证据的维度出分,不出综合总分(对应 UI 流程二)。 |
| **设备态用户** | 未登录、以匿名设备 ID 标识的用户。登录后数据迁移到正式账号。详见第 3 章。 |
| **评测任务 (Assessment)** | 一次检测的完整生命周期对象,贯穿采集→测量→报告,以 `assessment_id` 唯一标识。 |

---

## 1. 产品概述

### 1.1 一句话定义

窗鉴是一款面向消费者的系统窗品质自检工具:用户拍摄或上传门窗照片,系统对拼角、喷涂、五金、密封等 9 项工艺维度做毫米级量化测量与评分,给出**可复现、可追溯、可信赖**的客观结论与改进建议。

### 1.2 目标用户

- 准备选购/已购买系统窗的消费者,想判断商家产品的真实工艺水平。
- 对「商家说得好,实物到底好不好」存在信息不对称、缺乏专业判断力的人群。

### 1.3 核心铁律(产品与工程的共同底线)

> **绝不评测证据中看不到的东西。**

任何维度,若输入图片中没有对应的可观测证据,一律输出「证据不足 / 弃权」,不参与评分。这条铁律决定了大量产品行为:必选图位缺失要阻断、可选维度缺图要诚实弃权、随手上传只评看得到的、报告里每个分都要能点开看证据框。后端在实现聚合、报告、配额时都必须尊重这条铁律。

### 1.4 产品目标(对应技术方案 1.2)

- **可复现**:同一组图多次评测,结果稳定。
- **可追溯**:每个扣分点定位到图中具体区域(证据框)。
- **可信赖**:分数带置信度,证据不足时主动弃权。
- **可校准**:能与真人专家评分对标(长期)。

### 1.5 范围与非目标

- **范围内**:铝合金系统窗/门窗的**静态图片**评测。
- **非目标(本期不做)**:塑钢/木窗/玻璃幕墙;视频/AR 实时评测;安装质量现场评估;出具有法律效力的鉴定报告。
- **免责**:所有报告须明示「本结果为辅助参考,非专业鉴定或法律依据」。

---

## 2. 用户旅程与「屏幕↔能力」映射

### 2.1 两条主流程

**流程一 · 全面检测**(追求综合总分)
```
首页 ──▶ 6 角度采集 ──▶ 拍摄/上传(实时非阻塞质检) ──▶ 测量分析中(轮询) ──▶ 报告首屏 ──▶ 逐项证据
   (Screen1)   (Screen2)          (Screen3)              (Screen4)         (Screen5)    (Screen6)
                                                                              │
                                                                              ▼
                                                                       补全检测(可选维度解锁)
                                                                          (Screen8)
```

**流程二 · 随手上传**(只有少量图、追求快速局部评测)
```
首页 ──▶ 随手上传(自动识别角度) ──▶ 测量分析中 ──▶ 局部评测报告(总分锁定态)
   (Screen1)      (Screen2b)            (Screen4)        (Screen5b)
                                                              │
                                                              ▼
                                                    补拍 3 必选图位 → 解锁综合总分
```

两条流程**共用同一套评测编排与报告底座**,差异只在「最小证据集是否满足 → 是否出综合总分」。后端不应实现两套逻辑,而应实现一套「按现有证据计算可评维度 + 总分门控」的统一引擎(详见第 6、7 章)。

### 2.2 屏幕 ↔ 能力域 ↔ 接口映射表

| # | 屏幕 | 主要能力域 | 关键接口(详见附录 A) |
|---|---|---|---|
| 1 | 首页 / 入口 | 用户与鉴权、历史、配额 | `GET /me`、`GET /assessments?recent`、`GET /quota` |
| 2 | 6 角度采集 | 采集与上传、质量门控 | `POST /assessments`、`POST /assessments/{id}/images`、`GET /upload-credential` |
| 3 | 拍摄取景(实时非阻塞质检) | 采集与上传、质量门控 | `POST /images/{id}/quality-check`(单图即时门控) |
| 4 | 测量分析中 | 评测编排 | `POST /assessments/{id}/submit`、`GET /assessments/{id}/status`(轮询) |
| 5 | 随手上传(自动识别角度) | 采集与上传、评测编排 | `POST /assessments`(mode=partial)、`POST /images:detect-slot` |
| 6 | 局部评测报告(总分锁定) | 报告与证据、补全、配额 | `GET /assessments/{id}/report` |
| 7 | 报告首屏(总分 + 等级) | 报告与证据 | `GET /assessments/{id}/report` |
| 8 | 逐项证据(测量值 + 证据框) | 报告与证据 | `GET /assessments/{id}/report?detail=full` |
| 9 | 检测记录 | 历史与补全 | `GET /assessments`、`GET /assessments:stats` |
| 10 | 补全检测(正向解锁) | 历史与补全、采集上传、评测编排 | `POST /assessments/{id}/images`、`POST /assessments/{id}/resubmit` |

> 该表是前端/QA 的索引:前端按屏找接口,QA 按屏验收,后端按下方各能力域章节实现。每个能力域章节会再展开它服务了哪些屏幕的哪些状态。

### 2.3 异常状态屏幕映射表〔评审回填〕

现有 10 屏覆盖**正常主链路**,但服务端接入时每个边界状态都必须有前端承载(《评审》2.3)。下表把后端状态/错误映射到必须存在的 UI 承载,并标 P0(阻塞后端联调)/ P1(可补稿)。**所有异常承载都遵守核心铁律:失败即打回/弃权/锁定/重试,绝不给低分伪装结论。**

| 后端状态 / 错误 | 必须的 UI 承载 | 优先级 | 关联章节 |
|---|---|---|---|
| `401 LOGIN_REQUIRED` / `402 QUOTA_EXCEEDED` | 全局账号/配额弹层(首页、提交、报告解锁复用) | **P0** | 3 / 9 |
| 设备态 / 登录态 / 免费剩余次数 | 首页配额与登录态展示 | **P0** | 3 / 9 |
| 登录后数据迁移完成 | 「记录已同步到账号」提示 | P1 | 3 |
| `QUALITY_REJECTED`(提交前硬打回) | 提交前质检拦截页(失败图位+原因+重拍 CTA) | **P0** | 5 |
| `AUTHENTICITY_FAILED` | 「无法鉴定真实性」报告态(无总分/无维度分) | **P0** | 5 / 7 |
| `QUEUED`/`QUALITY_GATE`/`AGGREGATING` | 测量页扩展为状态机组件(非只「测量中」) | **P0** | 6 |
| `FAILED` / `VLM_UNAVAILABLE` / 超时 | 可重试失败态 | **P0** | 6 |
| 图片 `UPLOADING/QUALITY_PENDING/SLOT_DETECTING` 等 | 图片状态 chip | **P0** | 4 |
| `SLOT_LOW_CONFIDENCE` | 低置信手动改图位交互 | **P0** | 4 |
| OSS 上传失败 / 证据图加载失败 | 上传失败重试、证据图占位 | P1 | 4 / 7 |
| 报告分享/导出结果、分享链接过期 | 分享导出结果态 | P1 | 7 |
| 删除确认 + 隐私清理反馈 | 删除二次确认与「图片报告一并删除」提示 | P1 | 8 / 10 |
| 补全后报告已更新 / 重算失败 | 「报告已更新」提示、重算失败重试 | P1 | 8 |
| `RATE_LIMITED` / `CONCURRENT_LIMIT_EXCEEDED` 等 | 限流/并发过多提示 | **P0**(限流)/ P1(文案细分) | 9 |

> **P0 必补 6 项**(《评审》4):全局账号/配额弹层、提交前质检硬打回页、真实性失败不出分报告态、评测失败/超时/模型不可用重试态、Prompt Pack v0.1 与输出 Schema(附录 D)、图片状态枚举与低置信手动确认。
> P0 项为后端联调前置依赖;P1 项可在 UI 补稿中加入,不阻塞后端主链路。

---

## 3. 能力域 · 用户与鉴权

服务屏幕:首页(登录态/剩余配额)、所有需归属数据的写操作。
核心策略:**免登录设备态试用 → 登录后绑定并迁移数据**(对应已确认的账号决策)。

### 3.1 用户模型:设备态 vs 正式账号

| 类型 | 标识 | 能力 | 数据归属 |
|---|---|---|---|
| **设备态用户** | `device_user_id`(服务端签发的持久匿名 ID) | 可发起检测、看本设备历史、消耗免费配额 | 数据挂在 `device_user_id` 名下,仅本设备可见,不跨端同步 |
| **正式账号** | `user_id`(以**手机号**为账号主键) | 全部能力 + 跨端云端同步 + 付费权益 | 数据挂在 `user_id` 名下,多端共享 |

- 第三方身份:**微信 UnionID** 作为可绑定到 `user_id` 的外部身份,用于小程序/公众号一键登录与同主体打通。`[MVP]`
- `[二期]` Apple 登录、运营商手机号一键登录(App 端转化优化)。

### 3.2 功能点

| 编号 | 功能点 | 说明 | 阶段 |
|---|---|---|---|
| F3.1 | 匿名设备态签发 | 客户端首次启动调 `POST /auth/anonymous`,服务端签发 `device_user_id` + token,客户端持久缓存 | MVP |
| F3.2 | 手机号登录 | 验证码登录;号码不存在则自动注册 | MVP |
| F3.3 | 微信登录 | 小程序 `code` → `code2session` → UnionID;已绑则直登,未绑引导补手机号 | MVP |
| F3.4 | 设备态 → 账号 数据迁移 | 登录成功后,把当前 `device_user_id` 名下的评测/历史迁移到 `user_id` | MVP |
| F3.5 | Token 续期 | access token 短期 + refresh token 续期 | MVP |
| F3.6 | 账号信息查询 | `GET /me` 返回登录态、昵称、配额概览(供首页渲染) | MVP |
| F3.7 | 多端登录与互踢策略 | 正式账号可多端同时在线;数据以服务端为准云端同步 | MVP |
| F3.8 | 微信号绑定/解绑 | 已登录账号补绑/解绑微信 | 二期 |

### 3.3 鉴权机制

- 所有接口走 `Authorization: Bearer <access_token>`;设备态与正式账号用**同一套 token 协议**,差别在 token 内含的 `subject_type`(`device` / `user`)与权限范围。
- **设备态权限边界**:可读写本设备数据、消耗按设备计的免费配额;**不可**跨端同步、不可享付费权益。命中这些操作时返回 `401 LOGIN_REQUIRED`,前端弹登录引导。
- access token 短期(建议 2h),`401 TOKEN_EXPIRED` 时用 refresh token 静默续期。

### 3.4 数据迁移规则(F3.4 细化)

登录成功且当前为设备态有数据时触发:

1. **目标账号为新注册**(手机号此前无账号)→ 直接把 `device_user_id` 名下全部数据 `owner` 改写为新 `user_id`。
2. **目标账号已存在**(老用户换设备登录)→ 把本设备数据**并入**已有账号(不覆盖、不去重删除),按时间排序合并历史。
3. 迁移为**幂等**操作:同一 `device_user_id` 已迁移过则不重复迁移。
4. 迁移完成后,`device_user_id` 名下清空,后续该设备的新检测直接挂在 `user_id` 名下(若仍保持登录)。
5. 【待确认】配额迁移口径:设备态已用免费次数,登录后是否计入账号当月配额?**默认:不叠加扣减,以账号配额为准重新计**(避免老用户被设备态消耗惩罚)。

### 3.5 关键接口(摘要,完整见附录 A)

| 接口 | 用途 |
|---|---|
| `POST /auth/anonymous` | 签发设备态 token + `device_user_id` |
| `POST /auth/sms-code` | 发送手机验证码(需图形/滑块验证防刷,见第 9 章) |
| `POST /auth/login` | 统一登录入口,`channel=phone\|wechat`,返回 token 对 + 是否触发迁移 |
| `POST /auth/refresh` | refresh token 续期 |
| `GET /me` | 当前主体信息 + 配额概览 |
| `POST /auth/wechat/bind` | 已登录账号绑定微信 `[二期]` |

### 3.6 验收标准

- 全新设备未登录即可走完一次完整检测并看到报告,数据挂在设备态。
- 同一手机号在 A 端检测、B 端登录后能看到 A 端的检测记录(经迁移/同步)。
- 设备态用户点「跨端同步/付费解锁」时,被 `401 LOGIN_REQUIRED` 拦截并弹登录。
- 迁移幂等:重复触发迁移不产生重复历史。

### 3.7 `GET /me` 响应字段固化〔评审回填〕

供首页一次性渲染登录态 + 配额,前端据此决定是否展示登录入口/剩余次数:

```json
{
  "subject_type": "device | user",
  "device_user_id": "string",
  "user_id": "string | null",
  "phone_masked": "138****8888 | null",
  "wechat_bound": false,
  "quota": { "free_remaining": 3, "paid_balance": 10, "free_reset_at": "ISO" },
  "recent_assessments": [ { "assessment_id": "string", "label": "string", "tier": "良好", "score": 79, "date": "ISO", "imgs": 6 } ]
}
```

### 3.8 账号/配额前端状态映射表〔评审回填〕

一个**全局账号/配额弹层**,被首页、提交测量、报告解锁三处复用:

| 触发 | 后端信号 | 弹层形态 |
|---|---|---|
| 设备态访问需登录能力(跨端同步/付费) | `401 LOGIN_REQUIRED` | 登录引导(手机验证码 + 微信入口) |
| 发起评测时余额为 0 | `402 QUOTA_EXCEEDED` | 据 `recommended_action` 展示:登录领免费 / 购买次数包 / 等待月初重置 |
| 登录成功且发生迁移 | `login` 返回 `migrated: true` | 「N 条本机记录已同步到账号」 |

**`402 QUOTA_EXCEEDED` 响应结构**:
```json
{
  "code": "QUOTA_EXCEEDED",
  "quota_snapshot": { "free_remaining": 0, "paid_balance": 0, "free_reset_at": "ISO" },
  "recommended_action": "login | purchase | wait_reset"
}
```

---

## 4. 能力域 · 采集与上传

服务屏幕:6 角度采集(Screen2)、拍摄取景(Screen3)、随手上传(Screen2b)、补全检测(Screen8)。
上传通道:**OSS 直传**(已确认)——客户端换临时凭证直传对象存储,服务端只登记引用与触发质检,不扛图片带宽。

### 4.1 图位定义(Slot)

| 图位代码 | 拍摄内容 | 必选 | 支撑维度 | 多张 |
|---|---|---|---|---|
| `OVERALL` | 整窗正面(含完整窗框+玻璃) | ✅ | D1 型材诚意、D2 比例、D3 喷涂 | 允许 |
| `CORNER` | 45° 拼角特写 | ✅ | D4 拼角工艺 | 允许 |
| `HARDWARE` | 执手/锁点特写 | ✅ | D7 五金、D8 锁点合页 | 允许 |
| `SECTION` | 型材断面/截面 | 可选 | D9 壁厚/隔热条 | 允许 |
| `DRAINAGE` | 底部排水区特写 | 可选 | D6 排水 | 允许 |
| `SEAL` | 胶条转角特写 | 可选 | D5 密封胶条 | 允许 |

- **综合总分门控**:`OVERALL+CORNER+HARDWARE` 三必选齐全才出综合总分;缺任一 → 走局部评测(总分锁定,见第 7 章)。
- **多张同图位**:每个图位可拍/传多张,**取质量门控最清晰的一张参与测量**,其余留存备查(对应 UI「取最清晰的一张参与测量」)。

### 4.2 OSS 直传时序

```
客户端                          服务端                       对象存储(OSS)
  │  GET /upload-credential ──▶  签发 STS/签名URL + object_key │
  │  ◀── credential + object_key                              │
  │  PUT 图片二进制 ───────────────────────────────────────▶ (直传)
  │  POST /assessments/{id}/images {object_key, slot} ──▶ 登记+校验+触发质检
  │  ◀── image_id, quality_check(异步:pending / 同步:结果)     │
```

- 凭证**短时效、最小权限、按 object_key 前缀限定**,防止越权写。
- 服务端登记时校验 object 确实存在且属于本次评测前缀,防伪造引用。

### 4.3 功能点

| 编号 | 功能点 | 说明 | 阶段 |
|---|---|---|---|
| F4.1 | 创建评测任务 | `POST /assessments` 返回 `assessment_id`;`mode=full`(全面)/`partial`(随手) | MVP |
| F4.2 | 换取上传凭证 | `GET /upload-credential` 签发 OSS 直传凭证 | MVP |
| F4.3 | 登记已传图片 | `POST /assessments/{id}/images` 绑定 `object_key`+`slot`,触发单图质检 | MVP |
| F4.4 | 随手上传自动识别角度 | `POST /images:detect-slot` 对图自动判定 slot+置信度;低置信标「识别中/待确认」 | MVP |
| F4.5 | 删除/替换图片 | 删除某张或某图位重传 | MVP |
| F4.6 | 采集进度查询 | 返回各图位已采集张数、必选完成度(供 Screen2 进度环) | MVP |
| F4.7 | 多图择优 | 同图位多张时按清晰度自动择优参评,其余标记备查 | MVP |

### 4.4 随手上传的自动识别(F4.4 细化)

- 上传后由**轻量分类**(MVP 可用 VLM/分类器)判定每张图属于哪个 slot,返回 `{slot, confidence}`。
- 置信度低于阈值 → 返回 `slot=UNKNOWN`,前端显示「识别中…/无法识别」,允许用户**手动指定 slot**。
- 识别结果决定「本次可评测维度」清单(Screen2b 下方的可评/锁定维度),后端据此在报告阶段只评有证据的维度。
- 【待确认】识别是同步返回还是异步轮询?**默认:同步快返**(单图分类秒级);批量上传时逐张返回。

### 4.5 图片约束【待确认默认值】

| 项 | 默认值 | 说明 |
|---|---|---|
| 格式 | JPG / PNG / HEIC | HEIC 由客户端转 JPG 或服务端转码;像素测量建议非有损二压 |
| 单图大小 | ≤ 10 MB | 超限前端压缩或拒传 |
| 分辨率下限 | 长边 ≥ 1600px | 低于则质量门控判「分辨率不足」打回(像素级测量需要) |
| 单图位张数上限 | 10 张 | 超限提示 |
| 单次评测总图上限 | 30 张 | 防滥用,配合配额 |
| 留存期限 | 见第 10 章合规 | 与隐私/删除权相关 |

### 4.6 图片生命周期状态枚举〔评审回填〕

每张图有独立生命周期,前端据此画「上传中/质检中/识别中」chip(《评审》3.2)。`upload_status` / `quality_status` / `detect_slot_status` 三条状态轴并行:

| 状态轴 | 枚举 | 说明 |
|---|---|---|
| 上传 | `UPLOADING` → `UPLOADED` / `UPLOAD_FAILED` | OSS 直传结果 |
| 质检 | `QUALITY_PENDING` → `QUALITY_PASSED` / `QUALITY_REJECTED` | L2 单图门控 |
| 识别(随手上传) | `SLOT_DETECTING` → `SLOT_CONFIRMED` / `SLOT_LOW_CONFIDENCE` | 自动识别角度 |
| 终态 | `DELETED` | 删除/替换 |

- `SLOT_LOW_CONFIDENCE` 必须有前端「手动改图位」交互(P0)。
- `selected_for_measurement: bool` 标记同图位多张择优的入选项(4.7)。

### 4.7 接口字段固化〔评审回填〕

**`GET /upload-credential`** 返回:
```json
{ "object_key": "string", "upload_url": "string", "sts": { "...": "可选 STS 临时凭证" },
  "expires_at": "ISO", "max_size_bytes": 10485760, "allowed_content_types": ["image/jpeg","image/png","image/heic"] }
```

**`POST /assessments/{id}/images`** 返回:
```json
{ "image_id": "string", "slot": "OVERALL|...|UNKNOWN", "upload_status": "UPLOADED",
  "quality_status": "QUALITY_PENDING", "detect_slot_status": "SLOT_CONFIRMED|SLOT_DETECTING|null",
  "selected_for_measurement": true }
```

**`POST /images:detect-slot`** 返回:
```json
{ "slot": "SECTION", "confidence": 0.92,
  "alternatives": [ { "slot": "OVERALL", "confidence": 0.05 } ],
  "requires_user_confirmation": false }
```
`requires_user_confirmation=true`(低置信)时,前端必须让用户手动确认/改图位。

### 4.8 关键接口(摘要)

`POST /assessments`、`GET /upload-credential`、`POST /assessments/{id}/images`、`POST /images:detect-slot`、`DELETE /assessments/{id}/images/{imageId}`、`GET /assessments/{id}`(含采集进度)。

### 4.9 验收标准

- 全面检测:必选三图位齐全前,「开始测量」按钮置灰并提示还差几项(对应 Screen2 禁用态)。
- 随手上传:传 1 张型材断面即可创建 partial 评测,系统识别出 `SECTION` 并列出可评维度。
- 同图位传 3 张,系统择优 1 张参评,报告证据框引用的是被选中那张。
- 上传凭证不可越权写其他评测前缀。

---

## 5. 能力域 · 质量门控与反作弊

服务屏幕:拍摄取景(Screen3 实时非阻塞提示)、采集与测量入口的硬门控。
设计要点:**两层门控**——拍摄时只「提醒」不「阻断」,测量前才「硬门控」。这样既不打断用户连拍(UI 的非阻塞设计),又守住「不拿糊图当做工差」的底线(技术方案 3.2)。

### 5.1 两层门控模型

| 层 | 时机 | 行为 | 对应 UI |
|---|---|---|---|
| **L1 实时建议(非阻塞)** | 拍摄取景时,逐帧/拍后即时 | 仅顶部 toast 提示「光线偏暗/请靠近」,**不挡快门、不拒图** | Screen3 顶部琥珀色提示 |
| **L2 硬门控(阻断)** | 提交测量前,对参评图逐张校验 | 不合格图**打回重拍**,以「这张太糊/太暗,请重拍」表达,**不计入测量、不给低分** | 进入 Screen4 前的拦截 |

> 关键原则(技术方案 3.2):门控结果对用户表达为「请重拍」,**绝不**把拍摄质量问题转化成产品质量低分。

### 5.2 质量检查项(L2 硬门控)

| 检查 | 方法 | 不合格动作 | 阶段 |
|---|---|---|---|
| 清晰度 | 拉普拉斯方差等模糊检测 | 打回重拍 | MVP |
| 曝光 | 过曝/欠曝/逆光检测 | 打回(逆光会吃掉倒影、橘皮纹) | MVP |
| 遮挡 | 关键区域被手指/反光/水印遮挡 | 打回 | MVP |
| 主体存在与完整 | 目标检测确认拼角图真有拼角、整窗图未截断 | 打回 / 提示重拍 | MVP |
| 分辨率 | 长边像素下限 | 打回(像素测量需要) | MVP |

- 每项输出 `{score, passed, hint}`;`hint` 为面向用户的重拍引导文案。
- 单图质检结果结构见附录 B(对应技术方案 13.2)。

### 5.3 反作弊与真实性(技术方案 3.3 / 3.4)

| 检查 | 说明 | 命中动作 | 阶段 |
|---|---|---|---|
| 渲染/效果图识别 | 高光分布、噪点统计、材质过完美等特征分类 | 真实性判「疑似渲染」→ **不出分**,提示克制 | MVP(基础) |
| EXIF 异常 | 缺失/异常作**弱信号**(可被剥离,不单独定罪) | 仅降真实性置信 | MVP |
| 多图一致性 | 整窗图与各特写图的颜色/纹理/光照是否同一扇窗 | 差异过大 → 提示「似乎不是同一扇窗,请重拍」 | MVP(轻量颜色+纹理) |
| 盗图/网图比对 | 图片指纹/相似度比对样板图 | 真实性判「疑似盗图」 | 二期 |
| AIGC 伪造识别 | 针对 AI 生成图 | 真实性判「疑似生成」 | 二期 |

- 真实性结论 `authenticity.verdict ∈ {real, suspected_render, suspected_stolen, uncertain}`(附录 B)。
- **硬规则**(技术方案 8.3):判定为渲染/盗图冒充 → **整份不出分**,返回「无法鉴定真实性」,而非给低分。
- 表达克制:对疑似造假**不轻易指控用户**,用「无法确认这是实物照片」这类措辞。

### 5.4 失败响应结构与检查枚举〔评审回填〕

**质量检查项枚举**(单图 `failed_checks[]` 取值):
`BLURRY` / `UNDEREXPOSED` / `OVEREXPOSED` / `BACKLIT` / `OCCLUDED` / `SUBJECT_MISSING` / `INCOMPLETE_OBJECT` / `RESOLUTION_TOO_LOW` / `INCONSISTENT_OBJECT`(多图非同窗)/ `SUSPECTED_RENDER`。

**`QUALITY_REJECTED`(422)响应**——提交前硬打回,失败不进测量、不扣配额:
```json
{
  "code": "QUALITY_REJECTED",
  "assessment_id": "string",
  "blocked_slots": ["CORNER"],
  "details": [
    { "image_id": "string", "slot": "CORNER", "failed_checks": ["BLURRY","UNDEREXPOSED"],
      "reshoot_hint": "拼角照太糊,请在自然光下靠近重拍", "can_retry": true }
  ]
}
```

**`AUTHENTICITY_FAILED`(409)响应**——不出分、不扣费、措辞克制:
```json
{
  "code": "AUTHENTICITY_FAILED",
  "verdict": "suspected_render | suspected_stolen | uncertain",
  "confidence": "high | medium | low",
  "reason_codes": ["TOO_PERFECT_HIGHLIGHT","NO_ENV_REFLECTION"],
  "consumer_message": "我们无法确认这是实物照片,暂时给不出评测结果",
  "charged": false
}
```

### 5.5 关键接口(摘要)

`POST /images/{id}/quality-check`(单图即时门控,供 Screen3)、质检与真实性结果随 `GET /assessments/{id}/status` 与报告一并返回;硬打回/真实性失败分别以 `QUALITY_REJECTED` / `AUTHENTICITY_FAILED` 返回(见 5.4)。

### 5.6 验收标准

- 暗光下拍摄:Screen3 弹非阻塞提示,但仍能按下快门并留存该图。
- 提交测量时若某必选图过糊:被 L2 拦截,提示重拍该图位,不进入测量、报告无该维度低分。
- 上传一张渲染效果图:真实性判「疑似渲染」,整份不出分并给克制提示。

---

## 6. 能力域 · 评测编排(核心)

服务屏幕:测量分析中(Screen4 进度/维度点亮)、补全后的增量重算。
这是把技术方案第 2、5、6、7、8 章落成**一套异步任务状态机 + 多轮核验流水线**的章节。全面检测与随手上传**共用同一引擎**,差异仅在最小证据集是否满足。

### 6.1 评测任务状态机

```
CREATED ──采集中──▶ COLLECTING ──submit──▶ QUEUED ──▶ QUALITY_GATE
                                                          │
                              ┌──质检打回──────────────────┤
                              ▼                            ▼ 通过
                     BLOCKED_RESHOOT              MEASURING(多轮推理)
                       (待补拍)                        │
                              ▲                         ▼
                              │                   AGGREGATING(聚合+自核验)
                  补拍后 resubmit                       │
                                          ┌──真实性不过──┤
                                          ▼             ▼
                                BLOCKED_AUTHENTICITY  COMPLETED(报告就绪)
                                  (不出分)
            任意阶段系统异常 ──▶ FAILED(可重试)
```

| 状态 | 含义 | 客户端表现 |
|---|---|---|
| `CREATED` / `COLLECTING` | 任务已建、采集中 | 采集页 |
| `QUEUED` | 已提交,排队等算力 | 测量页(0%) |
| `QUALITY_GATE` | L2 硬门控中 | 测量页 |
| `MEASURING` | 多轮推理中 | 测量页进度+维度点亮(Screen4) |
| `AGGREGATING` | 聚合、自核验、硬降级判定 | 测量页(尾段) |
| `COMPLETED` | 报告就绪 | 跳报告页 |
| `BLOCKED_RESHOOT` | 必选图被打回 | 回采集页提示重拍 |
| `BLOCKED_AUTHENTICITY` | 真实性不通过 | 「无法鉴定真实性」页 |
| `FAILED` | 系统异常 | 可重试提示 |

### 6.2 处理流水线(技术方案 2.1 落地)

```
1.摄入 ─▶ 2.证据校验门控 ─▶ 3.CV预处理测量 ─▶ 4.多模型推理(多轮) ─▶ 5.聚合 ─▶ 6.自核验 ─▶ 7.结构化报告
```

| 阶段 | 职责 | 产物(落库可回放) | 阶段标注 |
|---|---|---|---|
| 1 摄入 | 关联图位、参评图择优 | 参评图清单 | MVP |
| 2 证据校验门控 | L2 质量门控 + 最小证据集检查 | 质检结果、缺失图位 | MVP |
| 3 CV 预处理测量 | 确定性测量:框玻比、拼角胶线宽、排水明孔 | 客观测量值(附录 B) | MVP(部分) |
| 4 多模型推理 | Pass A/B×N/C + Challenger | 各轮维度分、证据框、置信 | MVP |
| 5 聚合 | 加权、弃权归一化、硬降级、区间分 | 总分区间+档位 | MVP |
| 6 自核验 | 挑战者复核「评分是否都有证据」 | 幻觉拦截记录 | MVP |
| 7 结构化报告 | 生成分层报告 | 最终报告(附录 B) | MVP |

> **观察与打分解耦、每步留证可回放、失败优于乱答**(技术方案 2.3)——后端每阶段中间产物全部落库,用于追溯、回归测试与校准。

### 6.3 多轮核验编排(技术方案 5、6 章落地)

对每个**有证据**的维度执行:

1. **Pass A 客观提取**:只描述「图中看到什么」,禁止打分。产出结构化事实清单。
2. **Pass B 评分 ×N**:仅基于 A 的事实 + 维度判据评分,跑 N 次(自一致性),统计**均值+方差**。方差大 → 置信下降。
3. **Pass C 证据复核**:核对 B 的每个评分能否在 A 里找到依据;找不到 → 撤销并标记幻觉。
4. **Challenger 对抗复核**:独立质疑高分点「证据够不够强」,逼出虚高 → 下修。
5. **三角验证**:CV 测量 / 分类器 / VLM 三类来源交叉印证;冲突时**以确定性测量为准下修**并降置信(技术方案 5.2)。

【待确认默认值】
- 自一致性轮数 `N`:**默认 3**(MVP 控成本,技术方案建议 3–5)。
- 分类器:MVP 用「CV 测量 + VLM + 多轮」双角验证,三角(自训练分类器)留二期。

### 6.4 进度与轮询协议(F6.x · 服务 Screen4)

客户端提交后轮询 `GET /assessments/{id}/status`。**字段固化**(《评审》3.4),前端据此驱动「测量状态机组件」(不止「测量中」一态):

| 字段 | 含义 | 驱动 UI |
|---|---|---|
| `state` | 状态机枚举(6.1) | 决定停留/跳转 |
| `progress` | 0–100 整体进度 | 进度条 62% |
| `eta_seconds` | 预计剩余秒 | 「预计剩余 00:12」 |
| `next_poll_ms` | 下次轮询间隔 | 动态调速 |
| `current_stage` | 当前流水线阶段(`QUEUED/QUALITY_GATE/MEASURING/AGGREGATING`) | 阶段文案 |
| `dimensions[]` | 各维度 `{label, phase: done\|active\|pending}` | 维度 chip 点亮 |
| `quota_reservation` | 配额预占状态(`reserved/confirmed/released`) | 调试/对账 |
| `result_ready` | 报告是否就绪 | true 时拉报告 |
| `failure_reason` | 失败原因码(`VLM_UNAVAILABLE`/`TIMEOUT`/...) | 失败态文案 |
| `retryable` | 是否可重试 | 显示「重试」按钮 |

#### 状态 → UI 文案映射〔评审回填〕

| `state` | 前端承载 | 文案示例 | 可操作 |
|---|---|---|---|
| `QUEUED` | 排队中 | 「正在排队,马上开始」 | 等待 |
| `QUALITY_GATE` | 质检中 | 「核验照片清晰度」 | 等待 |
| `MEASURING` | 测量中(Screen4) | 「逐项核验拼角与喷涂工艺」 | 等待 |
| `AGGREGATING` | 聚合中 | 「正在汇总评分」 | 等待 |
| `COMPLETED` | 跳报告 | — | 看报告 |
| `BLOCKED_RESHOOT` | 回采集页 | 「这几张需要重拍」 | 去重拍 |
| `BLOCKED_AUTHENTICITY` | 不可鉴定态 | 「无法鉴定真实性」 | 看说明 |
| `FAILED`(`retryable`) | 可重试失败 | 「分析中断,可重试」 | 重试 |

- 轮询节奏:【待确认】**默认每 1.5–2s 一次**,以服务端 `next_poll_ms` 为准。
- 进度为**确定性进度**(已完成维度数/总维度数 + 阶段权重),非伪进度,**单调不回退**。

#### `POST /assessments/{id}/submit` 幂等行为〔评审回填〕

| 重复提交时任务处于 | 返回 |
|---|---|
| 进行中(`QUEUED`..`AGGREGATING`) | 同一任务当前状态(不新建) |
| 已 `COMPLETED` | 报告引用 |
| 质检不过 | `QUALITY_REJECTED`(5.4) |
| 配额不足 | `QUOTA_EXCEEDED`(3.8) |

### 6.5 聚合与评分模型(技术方案 8 章落地)

- **加权聚合**:各维度按权重加权求和;权重初值由专家给定(附录 C),拼角/密封/五金权重高于纯外观比例。
- **弃权归一化**:弃权维度不参与加权,对剩余权重**归一化**(避免缺项稀释或抬高分数)。
- **区间分 + 置信**:对外输出 `min–median–max` + 置信等级(高/中/低),而非虚假精确单值。
- **硬降级(Hard Cap)**:结构性硬伤封顶,不被高分稀释——
  - 拼角明显阶梯/错位 → 总分封顶(如 ≤55);
  - 排水明孔外露+粗糙塑料盖 → 封顶;
  - 胶条转角塌陷/断口 → 密封判差并压总分上限;
  - 渲染/盗图 → 不出分。
  - 触发硬降级**必须有证据框且置信达标**(防误伤)。
- **档位**:85–100 卓越 / 70–84 良好 / 50–69 一般 / 0–49 较差。
- **总分门控**:最小证据集不满足 → 不出综合总分(局部评测锁定态,第 7 章)。

### 6.6 容错与一致性【待确认默认值】

| 项 | 默认 | 说明 |
|---|---|---|
| 单任务总超时 | 90s | 超时转 `FAILED`,可重试;不向用户收费/扣配额 |
| VLM 单次调用重试 | 2 次指数退避 | 失败计入该轮无效,不污染方差 |
| 失败是否扣配额 | 否 | `FAILED`/`BLOCKED_*` 不扣免费配额(第 9 章) |
| 幂等 | `submit`/`resubmit` 幂等键 | 防重复提交产生多任务 |
| 结果不可变 | `COMPLETED` 后报告快照固化 | 补全走新一轮 `resubmit` 生成新版本 |

### 6.7 关键接口(摘要)

`POST /assessments/{id}/submit`、`GET /assessments/{id}/status`、`POST /assessments/{id}/resubmit`(补全后增量重算)、`GET /assessments/{id}/report`。

### 6.8 验收标准

- 提交后 status 进度**单调不回退**,维度 chip 按测量顺序点亮,与 Screen4 一致。
- 同一组图重复评测,各维度分数方差在阈值内(可复现)。
- CV 测得拼角胶线偏粗但 VLM 给高分时,最终以测量下修并降该维度置信。
- 拼角明显错位:触发硬降级,总分被封顶且附证据框。
- 任务超时 → `FAILED` 且不扣配额,可一键重试。

---

## 7. 能力域 · 报告与证据

服务屏幕:报告首屏(Screen5)、逐项证据(Screen6)、局部评测报告(Screen5b)。
一个报告接口 `GET /assessments/{id}/report` 覆盖三种形态,靠 `report_type` 与 `detail` 参数区分。

### 7.1 报告三形态

| 形态 | 触发条件 | 核心差异 | UI |
|---|---|---|---|
| **完整报告** | 最小证据集满足 | 有综合总分+档位+置信 | Screen5/6 |
| **局部报告(锁定态)** | 最小证据集不满足 | 综合总分**锁定**,只给已评维度 | Screen5b |
| **不可鉴定** | 真实性不通过 | 不出分,给克制提示 | 5.3 |

### 7.2 报告内容结构(对应技术方案 13.5)

- **首屏(分层呈现技术方案 10.2)**:
  - 综合评分(区间中位数)+ `/100`、档位 badge、置信 badge(高/中/低);
  - 精密刻度尺 + marker(0/50较差·一般·良好·卓越/100);
  - 一句话结论 + `评分区间 75–83 · N 图 · X 项已测 · Y 项待补`。
- **分项明细列表**:各维度 `{label, score, color}`;弃权项显示虚线 + 「待补拍」(色阶:绿≥80 / 黄60–79 / 红<60)。
- **逐项证据卡片(Screen6)**,每个已评维度:
  - `code`(D4)+`label`+`score`/100 + scorebar + 置信;
  - **证据图 + 高亮证据框**(`bbox`)+ 放大镜细节 + 图位标签;
  - **测量数据行**(如 胶线宽度 0.8mm / 标准 ≤0.5mm / 阶梯感 轻微);
  - **一句话结论**:现状 + 影响("胶线略粗…长期密封均匀性略逊…")。
- **弃权卡片**:`code`+`label`+「待补拍」+ 原因 + 「补拍 X 解锁评分」CTA。
- **局部报告(Screen5b)**:总分锁定卡(待解锁,说明需整窗+拼角+五金三角度)、证据来源 chips、补拍解锁 CTA、已评测维度列表、待补拍维度(locked 列表)。
- **底部免责**:固定展示「本结果为辅助参考,非专业鉴定或法律依据」。

### 7.3 证据绑定(技术方案 7.4,ToC 信任关键)

- 每个给分/扣分点**必须**绑定 `evidence_boxes`(图 + bbox + note),用户可点开核对。
- 报告内所有分值均为**区间口径**;消费者侧默认展示中位数 + 置信标识,展开可看区间。

### 7.4 功能点

| 编号 | 功能点 | 阶段 |
|---|---|---|
| F7.1 | 获取报告(完整/局部/不可鉴定三态) | MVP |
| F7.2 | 逐项证据详情(测量值 + 证据框 + 结论) | MVP |
| F7.3 | 报告分享/导出(图片或链接) | MVP(导出图)/ 二期(H5 分享页) |
| F7.4 | 弃权项的补拍解锁入口(衔接第 8 章) | MVP |

### 7.5 关键接口(摘要)

`GET /assessments/{id}/report`(`detail=summary\|full`)、`POST /assessments/{id}/report:share`(生成分享凭证)。

### 7.6 验收标准

- 完整报告:首屏总分、档位、置信、刻度尺 marker 与 Screen5 一致;每个已评维度可点开看证据框。
- 局部报告:总分显示锁定态,列出「需补 整窗+拼角+五金」,已评维度正常出分。
- 渲染图:报告呈现「无法鉴定真实性」,无总分、无维度分。
- 每个非弃权维度都至少有一个 `evidence_box`。

### 7.7 报告响应结构与分享字段〔评审回填〕

**`GET /assessments/{id}/report`** 顶层固化:
```json
{
  "report_type": "full | partial | unauthentic",
  "detail": "summary | full",
  "overall": { "score_range": {"min":75,"median":79,"max":83}, "tier": "良好",
               "confidence": "high", "hard_cap_triggered": false, "hard_cap_reason": null },
  "completeness": { "complete": false, "missing_slots": ["SECTION"], "abstained_dimensions": ["D9"] },
  "dimensions": [ /* 见技术方案 13.4:status/score_range/confidence/evidence_boxes[]/challenger_flag/abstain_reason */ ],
  "authenticity": { "verdict": "real", "confidence": "high" },
  "consumer_summary": { "headline": "string", "improvement_tips": ["string"] },
  "disclaimer": "本结果为辅助参考,非专业鉴定或法律依据。"
}
```
- `report_type=unauthentic` 时:`overall` 与 `dimensions` 为空,前端走「无法鉴定真实性」态。
- `report_type=partial` 时:`overall` 锁定(不出综合分),只返回已评维度。
- **免责声明由服务端统一下发**(`disclaimer` 字段),前端固定露出,不自行硬编码。

**`POST /assessments/{id}/report:share`** 返回:
```json
{ "share_id": "string", "share_url": "string", "expires_at": "ISO", "permission": "public_readonly" }
```
分享链接过期/无权限访问时,目标页返回明确失败态(P1)。

---

## 8. 能力域 · 历史与补全

服务屏幕:检测记录(Screen7)、补全检测(Screen8)。

### 8.1 历史记录(Screen7)

| 编号 | 功能点 | 说明 | 阶段 |
|---|---|---|---|
| F8.1 | 历史列表 | 倒序;项含 `{label, tier, score, date, imgs}` | MVP |
| F8.2 | 聚合统计 | 已检测窗数、平均评分、待补拍项数(顶部条) | MVP |
| F8.3 | 档位筛选 | 全部/卓越/良好/一般/较差 | MVP |
| F8.4 | 搜索 | 按名称搜索 | 二期 |
| F8.5 | 重命名/删除记录 | 编辑窗户名称、删除记录(联动隐私删除权) | MVP |

- 列表数据归属遵循第 3 章:设备态看本设备,登录看账号(含迁移后)。

### 8.2 补全检测(Screen8 · 正向解锁激励)

补全是「为可选维度/锁定总分补图位 → 增量重算」的闭环,**以正向激励表达**(「再补 2 个角度让报告更完整,可解锁 N 项评分」),而非惩罚式。

| 编号 | 功能点 | 说明 | 阶段 |
|---|---|---|---|
| F8.6 | 缺失图位与可解锁维度计算 | 对一次评测,列出缺哪些图位、各能解锁哪些维度 | MVP |
| F8.7 | 补拍/补传图位 | 复用第 4 章上传;补到已有 `assessment_id` | MVP |
| F8.8 | 增量重算 | `POST /assessments/{id}/resubmit`,只评新解锁维度,合并进报告并**生成新报告版本** | MVP |
| F8.9 | 局部→完整 升级 | 补齐必选三图位后,从局部锁定态升级出综合总分 | MVP |
| F8.10 | 一键补拍全部 | 串起所有缺失图位的拍摄向导 | MVP |

### 8.3 增量重算规则

- 已评维度**默认不重算**(报告快照固化);仅评新解锁维度,再按第 6.5 聚合**重算总分**(因弃权归一化变化,总分会变)。
- 每次 `resubmit` 产生新报告版本,历史可追溯旧版本。【待确认】是否对用户暴露版本历史?**默认:只展示最新,后台留版本。**
- 增量重算同样受配额约束(第 9 章)——【待确认】补拍重算是否**单独计一次配额**?**默认:补全不再单独扣免费配额(视为同一次检测的延续)**,但有防刷上限。

### 8.4 关键接口(摘要)

`GET /assessments`(列表,支持 `tier`/分页)、`GET /assessments:stats`(聚合)、`PATCH /assessments/{id}`(改名)、`DELETE /assessments/{id}`、`GET /assessments/{id}/missing-slots`、`POST /assessments/{id}/resubmit`。

### 8.5 验收标准

- 补 SECTION 图位后,重算解锁壁厚/隔热条两项,报告新增对应卡片,总分随归一化更新。
- 局部报告补齐整窗+拼角+五金后,升级为完整报告并出综合总分。
- 删除记录后,该记录及其图片按隐私策略不可再访问(第 10 章)。

### 8.6 接口字段固化与删除清理〔评审回填〕

**`GET /assessments/{id}/missing-slots`** 返回:
```json
{
  "missing_slots": ["SECTION","DRAINAGE"],
  "unlock_dimensions": ["D9_壁厚","D9_隔热条","D6_排水"],
  "required_for_overall": ["OVERALL","CORNER","HARDWARE"],
  "optional_improvements": ["SECTION","DRAINAGE","SEAL"]
}
```
`required_for_overall` 列出仍缺的、解锁综合总分必须补的图位(局部→完整升级用)。

**`POST /assessments/{id}/resubmit`** 返回:
```json
{ "assessment_id": "string", "report_version": 2, "state": "QUEUED",
  "newly_unlocked_dimensions": ["D9_壁厚","D9_隔热条"], "charged": false }
```
- `charged=false`:补全重算默认不单独扣配额(8.3)。
- MVP **只展示最新报告版本**,后台保留历史版本;补全完成对用户提示「报告已更新」(P1)。

**`DELETE /assessments/{id}`** 删除语义(联动隐私,第 10 章):删除评测记录 + 关联图片(OSS)+ 中间产物(各轮评分/测量) + 使已生成的分享链接失效。删除前二次确认,文案明确「相关图片和报告将一并删除」(P1)。

---

## 9. 能力域 · 配额计费与防刷限流

服务屏幕:首页剩余次数、检测发起前的配额校验、局部/完整报告的解锁入口。
已确认模型:**每月免费 N 次 → 用完购买次数包/积分 → 每次完整检测扣 1 次**。

### 9.1 配额与积分模型

| 概念 | 说明 |
|---|---|
| **免费月配额** | 每账号(含设备态)每自然月 `N` 次,跨月重置。【待确认】`N` 默认 **3** |
| **付费余额** | 购买的次数包/积分,**不随月清零**(长期有效或按【待确认】有效期) |
| **扣减顺序** | 优先扣免费月配额,免费用尽再扣付费余额 |
| **一次消耗** | 一次**完整检测**(`COMPLETED`)消耗 1 次 |

【待确认】
- 局部评测(随手上传)是否计一次消耗?**默认:计一次**(同样跑完整引擎);若后续按算力差异化,可对局部折价。
- 补全重算是否单独扣?**默认:不单独扣**(同一次检测延续,见 8.3),但受防刷上限约束。

### 9.2 计费触发与扣减规则

- **何时扣**:任务进入 `MEASURING` 前做配额**预占**(防并发超扣),`COMPLETED` 时**确认扣减**。
- **不扣的情形**:`FAILED` / `BLOCKED_RESHOOT` / `BLOCKED_AUTHENTICITY` → 释放预占,不扣减(与 6.6 一致)。
- **配额不足**:发起检测时余额(免费+付费)为 0 → 返回 `402 QUOTA_EXCEEDED`,前端引导购买。
- **设备态配额**:按设备计;登录迁移后以账号配额为准(见 3.4 待确认口径)。

### 9.3 购买与支付

| 编号 | 功能点 | 说明 | 阶段 |
|---|---|---|---|
| F9.1 | 次数包/积分商品列表 | `GET /products` 返回可售次数包(如 10 次/50 次)与价格 | MVP |
| F9.2 | 下单 | `POST /orders` 创建订单,返回支付参数 | MVP |
| F9.3 | 支付回调与发货 | 支付成功回调 → 幂等入账增加付费余额 | MVP |
| F9.4 | 余额与流水查询 | 当前免费/付费余额、消耗与购买流水 | MVP |
| F9.5 | 退款处理 | 按渠道退款 → 冲正余额 | 二期 |

**支付渠道(与端解耦但需适配各端合规)**:
- 小程序 / 公众号 / H5 → **微信支付**。`[MVP]`
- App(iOS)数字内容 → **Apple IAP**(苹果合规要求,服务端做票据校验入账)。`[MVP/二期]`【待确认 App 上架节奏】
- App(Android)/ H5 → 微信/支付宝。
- 服务端订单与「发货(加余额)」对各渠道**统一抽象**,回调**幂等**,以服务端记账为准。

### 9.4 防刷与限流

免登录试用 + VLM 高成本 → 防刷是成本红线。

| 措施 | 说明 | 阶段 |
|---|---|---|
| 短信验证码防刷 | 图形/滑块验证 + 单号/单 IP 频率限制 | MVP |
| 设备态滥用控制 | 单设备/单 IP 免费配额上限 + 设备指纹,防批量刷匿名额度 | MVP |
| 评测发起限流 | 单账号并发评测数上限、单位时间发起上限 | MVP |
| 上传滥用控制 | 单次评测图片数上限(见 4.5)、异常大图拒收 | MVP |
| 真实性门控 | 渲染/盗图不出分(第 5 章)亦抑制「乱传刷量」 | MVP |
| 风控标记 | 异常行为打标,必要时降级/人工复核 | 二期 |

### 9.5 关键接口(摘要)

`GET /quota`(免费+付费余额)、`GET /products`、`POST /orders`、支付回调 `POST /payments/callback/{channel}`、`GET /wallet/transactions`。

### 9.6 验收标准

- 免费 3 次用尽后发起检测 → `402 QUOTA_EXCEEDED`,引导购买;购买 10 次包后可继续。
- 任务失败/被打回/不可鉴定:配额预占被释放,余额不减。
- 并发发起多次检测:预占机制保证不超扣免费额度。
- 支付回调重复到达:幂等,余额只加一次。

### 9.7 试用版最低闭环与字段固化〔评审回填〕

**MVP 分级**(《评审》3.8):若 MVP 要开放真实 VLM 调用,**最低必须**闭环 = 免费次数 + 用尽拦截 + 限流;**支付购买页可作为商业化 MVP 单独任务拆出**(F9.1–F9.3 标 `[MVP-商业化]`,不阻塞试用主链路)。

| 闭环层级 | 范围 | 阶段 |
|---|---|---|
| 试用最低闭环 | 免费次数展示、用尽 `402` 拦截、限流提示 | **MVP-必须** |
| 商业化闭环 | 次数包商品、下单、支付回调发货 | MVP-商业化(可拆) |

**`GET /quota`** 字段固化:
```json
{ "free_remaining": 3, "free_reset_at": "ISO", "paid_balance": 10, "reserved_count": 1 }
```
`reserved_count`:进行中任务的配额预占数(`reserve`→`confirm`/`release`,见 9.2)。

**限流错误细分**(均为 `429`,前端按类型给不同文案):

| code | 触发 | 前端 |
|---|---|---|
| `RATE_LIMITED` | 通用频率超限 | 退避重试 |
| `CONCURRENT_LIMIT_EXCEEDED` | 并发评测数超上限 | 「有任务进行中,请稍候」 |
| `UPLOAD_LIMIT_EXCEEDED` | 单次评测/单位时间上传超限 | 提示精简图片 |
| `SMS_RATE_LIMITED` | 验证码发送过频 | 倒计时再试 |

---

## 10. 全局非功能需求

### 10.1 性能与 SLA【待确认目标值】

| 指标 | 默认目标 | 说明 |
|---|---|---|
| 评测端到端时延 | P50 ≤ 30s,P95 ≤ 60s | 多轮 VLM 主导;超 90s 转 `FAILED`(6.6) |
| 同步接口响应 | P95 ≤ 500ms | 上传登记、状态查询、报告读取等 |
| 服务可用性 | ≥ 99.5% | 核心读写链路 |
| 状态轮询 | 服务端下发 `next_poll_ms` 调速 | 避免无效高频轮询 |

### 10.2 并发与扩展

- 评测为**异步任务**,经队列削峰;算力(VLM 调用)与 Web 层解耦,可独立弹性扩缩。
- 配额预占(9.2)保证高并发下不超扣。
- 大图走 OSS 直传(第 4 章),Web 层不扛图片带宽。

### 10.3 可观测与校准支撑

- **每步留证落库**(6.2):测量值、各轮评分、置信、挑战者意见全部可回放,支撑追溯与回归。
- 日志/指标/链路追踪:任务各阶段耗时、VLM 调用成功率与耗时、各状态分布。
- **漂移监控** `[长期]`(技术方案 9.3):VLM 版本/接口变更可能引起结果漂移,设回归测试集,**变更必跑**;模型版本固定。
- **AI vs 专家对标** `[长期]`(技术方案 9):相关系数/MAE 作为准确性核心指标。

### 10.4 合规与隐私(**仅国内**,已确认)

- 遵循《个人信息保护法》《网络安全法》《数据安全法》;数据**境内存储**。
- **图片为个人信息**:上传前明确告知用途并取得授权;隐私政策披露用途与范围。
- **第三方 VLM 数据流向**:在隐私政策中披露图片会送至第三方模型(Gemini)处理。【待确认是否需脱敏/最小化】
- **留存期与删除权**:【待确认默认】图片与评测留存期(如 12 个月);用户删除记录(8.5)即删除关联图片与中间产物。
- **明确免责**:报告固定展示「辅助参考,非专业鉴定或法律依据」;对疑似造假措辞克制(5.3)。
- 不做 GDPR / 跨境(仅国内范围内)。

### 10.5 降级与容灾

- VLM 接口不可用/超时:任务转 `FAILED` 可重试,不扣配额;必要时排队等待恢复而非乱答(失败优于乱答)。
- 真实性/质检模块异常:宁可保守拦截或弃权,不放行错误评分。
- OSS/支付等外部依赖:回调幂等、对账补偿。

---

## 11. 状态机与错误码总表

### 11.1 评测任务状态(汇总 6.1)

`CREATED` → `COLLECTING` → `QUEUED` → `QUALITY_GATE` → `MEASURING` → `AGGREGATING` → `COMPLETED`
旁路:`BLOCKED_RESHOOT`(待补拍)、`BLOCKED_AUTHENTICITY`(不出分)、`FAILED`(可重试)。

### 11.2 错误码总表

| HTTP | code | 含义 | 前端处理 |
|---|---|---|---|
| 401 | `LOGIN_REQUIRED` | 设备态触碰需登录能力(跨端同步/付费) | 弹登录引导 |
| 401 | `TOKEN_EXPIRED` | access token 过期 | refresh 静默续期 |
| 402 | `QUOTA_EXCEEDED` | 免费+付费余额为 0 | 引导购买次数包 |
| 403 | `FORBIDDEN` | 越权访问他人资源 | 拦截 |
| 404 | `NOT_FOUND` | 资源不存在 | 提示 |
| 409 | `AUTHENTICITY_FAILED` | 真实性不通过,不出分 | 展示「无法鉴定真实性」 |
| 409 | `IDEMPOTENT_CONFLICT` | 重复提交冲突 | 复用既有任务 |
| 422 | `QUALITY_REJECTED` | L2 质检打回(附 `reshoot_hint`) | 提示重拍对应图位 |
| 422 | `MIN_EVIDENCE_UNMET` | 最小证据集不满足(全面检测) | 提示补必选图位/转局部 |
| 429 | `RATE_LIMITED` | 通用频率超限 | 退避重试 |
| 429 | `CONCURRENT_LIMIT_EXCEEDED` | 并发评测数超上限 | 「有任务进行中,请稍候」 |
| 429 | `UPLOAD_LIMIT_EXCEEDED` | 上传超限 | 提示精简图片 |
| 429 | `SMS_RATE_LIMITED` | 验证码发送过频 | 倒计时再试 |
| 500 | `INTERNAL` / `VLM_UNAVAILABLE` | 服务/模型异常 | 可重试,不扣配额 |

> `QUALITY_REJECTED`(5.4)、`AUTHENTICITY_FAILED`(5.4)、`QUOTA_EXCEEDED`(3.8)的响应体结构见对应章节;此表仅列码与处理。

---

## 附录 A. API 接口规格(总表)

> 完整请求/响应字段在各能力域章节已说明;此处为后端的接口索引。鉴权除标注外均需 Bearer Token(设备态或账号)。

| 能力域 | Method & Path | 用途 |
|---|---|---|
| 鉴权 | `POST /auth/anonymous` | 签发设备态 token + `device_user_id` |
| 鉴权 | `POST /auth/sms-code` | 发送手机验证码(防刷) |
| 鉴权 | `POST /auth/login` | 统一登录(`channel=phone\|wechat`),返回 token + 迁移标记 |
| 鉴权 | `POST /auth/refresh` | 续期 |
| 鉴权 | `GET /me` | 主体信息 + 配额概览 |
| 采集 | `POST /assessments` | 创建评测(`mode=full\|partial`) |
| 采集 | `GET /upload-credential` | OSS 直传凭证 |
| 采集 | `POST /assessments/{id}/images` | 登记已传图(`object_key`+`slot`),触发质检 |
| 采集 | `POST /images:detect-slot` | 随手上传自动识别角度 |
| 采集 | `DELETE /assessments/{id}/images/{imageId}` | 删除/替换图 |
| 采集 | `GET /assessments/{id}` | 评测详情(含采集进度) |
| 质检 | `POST /images/{id}/quality-check` | 单图即时门控(Screen3) |
| 评测 | `POST /assessments/{id}/submit` | 提交测量(幂等) |
| 评测 | `GET /assessments/{id}/status` | 轮询进度(state/progress/eta/dimensions) |
| 评测 | `POST /assessments/{id}/resubmit` | 补全后增量重算 |
| 报告 | `GET /assessments/{id}/report` | 报告(`detail=summary\|full`) |
| 报告 | `POST /assessments/{id}/report:share` | 生成分享凭证 |
| 历史 | `GET /assessments` | 列表(`tier`/分页) |
| 历史 | `GET /assessments:stats` | 聚合统计 |
| 历史 | `PATCH /assessments/{id}` | 重命名 |
| 历史 | `DELETE /assessments/{id}` | 删除(联动隐私删除) |
| 补全 | `GET /assessments/{id}/missing-slots` | 缺失图位与可解锁维度 |
| 计费 | `GET /quota` | 免费+付费余额 |
| 计费 | `GET /products` | 次数包商品 |
| 计费 | `POST /orders` | 下单 |
| 计费 | `POST /payments/callback/{channel}` | 支付回调(幂等,免鉴权按签名校验) |
| 计费 | `GET /wallet/transactions` | 余额流水 |

### A.1 核心响应示例

**`GET /assessments/{id}/status`**(测量中)
```json
{
  "assessment_id": "as_123",
  "state": "MEASURING",
  "current_stage": "MEASURING",
  "progress": 62,
  "eta_seconds": 12,
  "next_poll_ms": 1500,
  "dimensions": [
    { "label": "型材诚意", "phase": "done" },
    { "label": "拼角工艺", "phase": "done" },
    { "label": "喷涂润泽", "phase": "active" },
    { "label": "五金品质", "phase": "pending" }
  ],
  "quota_reservation": "reserved",
  "result_ready": false,
  "failure_reason": null,
  "retryable": false
}
```

---

## 附录 B. 数据模型 / Schema

> 评测域复用《技术方案》第 13 章(13.1 摄入 / 13.2 质量门控 / 13.3 CV 测量 / 13.4 单维度评分 / 13.5 最终报告)。本附录补充产品化新增实体。

### B.1 用户与账号
```json
{
  "user": { "user_id": "string", "phone": "string", "wechat_unionid": "string|null", "created_at": "ISO" },
  "device_user": { "device_user_id": "string", "migrated_to": "user_id|null" }
}
```

### B.2 评测任务(贯穿生命周期)
```json
{
  "assessment_id": "string",
  "owner": { "type": "device|user", "id": "string" },
  "mode": "full|partial",
  "state": "CREATED|...|COMPLETED|BLOCKED_RESHOOT|BLOCKED_AUTHENTICITY|FAILED",
  "label": "客厅推拉主窗",
  "images": [ /* 见技术方案 13.1,含 slot、object_key、quality(13.2)、measurements(13.3) */ ],
  "report_version": 1,
  "created_at": "ISO", "completed_at": "ISO|null"
}
```

### B.3 配额与钱包
```json
{
  "quota": { "free_remaining": 3, "free_reset_at": "ISO", "paid_balance": 10 },
  "wallet_txn": { "txn_id": "string", "type": "consume|purchase|refund|reserve|release", "amount": -1, "ref_assessment": "string|null", "created_at": "ISO" },
  "order": { "order_id": "string", "product_id": "string", "channel": "wechat|apple|alipay", "amount_fen": 0, "status": "created|paid|refunded", "credits": 10 }
}
```

### B.4 报告(复用技术方案 13.5,要点)
- `overall{score_range, tier, confidence, hard_cap_triggered, hard_cap_reason}`
- `completeness{complete, missing_slots[], abstained_dimensions[]}`
- `dimensions[]`(13.4:`status`、`score_range`、`confidence`、`evidence_boxes[]`、`challenger_flag`、`abstain_reason`)
- `authenticity{verdict, confidence}`
- `consumer_summary{headline, improvement_tips[]}`、`disclaimer`

---

## 附录 C. 维度体系与判据

> 完整维度判据、可观测代理特征、依赖图位见《技术方案》第 4 章(4.1 维度总表 / 4.3 判据示例)。后端实现要点:

- 9 维度(D1–D9)各声明依赖图位;图位缺失/质量不达标 → 该维度**弃权**(核心铁律)。
- 每维度权重初值由专家给定(技术方案 8.1),**弃权维度不参与加权并归一化**。
- 档位与色阶:绿 ≥80 / 黄 60–79 / 红 <60;总分档位 卓越/良好/一般/较差。
- 锚定参考图集(技术方案 4.2):MVP 用专家口述判据 + 少量代表图 few-shot;`[二期]` 规模化锚点库。

| 维度 | 名称 | 依赖图位 | 主要手段 | 阶段 |
|---|---|---|---|---|
| D1 | 型材诚意 | OVERALL | CV + VLM | MVP |
| D2 | 整体比例 | OVERALL | VLM | MVP |
| D3 | 喷涂润泽 | OVERALL | 分类器 + VLM | MVP(VLM)/二期(分类器) |
| D4 | 拼角工艺 | CORNER | CV + 分类器 + VLM | MVP |
| D5 | 密封胶条 | SEAL / OVERALL | 分类器 + VLM | MVP(VLM)/二期 |
| D6 | 排水设计 | DRAINAGE / OVERALL | CV + VLM | MVP |
| D7 | 五金品质 | HARDWARE | LOGO 识别 + VLM | MVP |
| D8 | 锁点合页 | HARDWARE / OVERALL | VLM(+二期 CV) | MVP(VLM) |
| D9 | 壁厚/隔热条 | SECTION | VLM(+标尺) | MVP |

---

## 附录 D. Prompt Pack v0.1〔评审回填〕

> 服务端稳定接入 VLM 的硬依赖。本附录把技术方案第 4(维度判据)、5(三角验证)、6(多轮核验)、8(聚合硬降级)章落成**可执行、带版本、带输入输出 Schema** 的 Prompt 契约。所有 Prompt 与维度判据版本号必须随评测中间产物落库,用于回放与漂移排查(10.3)。
>
> MVP 模型:Gemini 3.5 Flash(技术方案约定)。链路:`Pass A → Pass B ×N → Pass C → Challenger → Aggregator`。

### D.0 Prompt 绑定元数据(每个 Prompt 必带)

| 字段 | 含义 |
|---|---|
| `prompt_version` | 如 `passA@v0.1`,变更必升版并跑回归集 |
| `model` | `gemini-3.5-flash`(固定版本,防漂移) |
| `temperature` | A/C/Challenger 低温(0–0.2 求稳);B 略高(0.3–0.5 配合自一致性采样) |
| `input_schema` | 输入结构(图、图位、维度判据、上游产物) |
| `output_schema` | 强制 JSON 输出结构(见 D.6) |
| `forbidden_behavior` | 明令禁止项(防幻觉) |
| `abstain_policy` | 何时必须弃权 |

> **贯穿全 Pack 的核心铁律**:绝不评测证据中看不到的东西。任一 Pass 凡输入图中无对应可观测证据,一律弃权,禁止凭先验补全。

### D.1 Pass A · 客观事实提取(`passA@v0.1`)

- **职责**:只描述「图中看到了什么」,产出结构化事实清单。**禁止打分、禁止评价、禁止推断不可见结构**。
- `temperature`: 0.1。`abstain_policy`:某图位缺失或质量不达标 → 该图位 `observations` 为空并标 `not_observable`。
- `forbidden_behavior`:不得给任何分数/等级;不得使用「好/差/精致/廉价」等评价词;不得描述图中不存在的部件。

```
[system]
你是门窗工艺的客观观察记录员。只陈述图像中可见的客观事实,不做任何质量评价或打分。
铁律:看不到的东西不要写。无法从图中观察到的特征,标记为 not_observable,禁止猜测。

[user]
图位: {slot}（如 CORNER 45°拼角特写）
待观察的可见特征清单: {observable_features}  // 来自该维度的"可观测代理特征"
CV 客观测量(若有): {cv_measurements}  // 如 corner_glue_line_width_px=0.8
请输出 JSON: { "observations": [ {"feature","description","visible":true|false,"image_region":[x,y,w,h]|null} ], "image_quality_note": "" }
```

### D.2 Pass B · 维度评分(`passB@v0.1`,跑 N 次自一致性)

- **职责**:仅基于 Pass A 的事实清单 + 该维度分档判据评分。**不得引入 A 中没有的观察**。
- `temperature`: 0.4(配合 N 次采样统计均值+方差;方差大→置信降,技术方案 6.1)。
- `abstain_policy`:Pass A 中支撑该维度的关键事实为空/`not_observable` → 输出 `status:"abstained"` + `abstain_reason`,**不打分**。

```
[system]
你是门窗工艺评分员。只能依据给定的"客观事实清单"和"分档判据"打分。
禁止使用事实清单里没有的信息。事实不足以支撑判断时,必须弃权(abstained),不要硬打分。

[user]
维度: {dimension_code} {dimension_name}      // 如 D4 拼角工艺
分档判据: {rubric}                           // 技术方案 4.3,优秀/良好/一般/差 + 分值区间
客观事实清单(Pass A 输出): {observations}
CV 测量(硬证据,若与主观判断冲突以此为准): {cv_measurements}
请输出 JSON: { "dimension": "...", "status":"scored|abstained", "score": 0-100|null,
  "matched_tier":"优秀|良好|一般|差|null", "evidence_refs":[观察feature], "abstain_reason": null|"..." }
```

### D.3 Pass C · 证据复核(`passC@v0.1`)

- **职责**:核对 Pass B 的每个评分能否在 Pass A 事实清单里找到依据。找不到 → 撤销该评分并标记幻觉。
- `temperature`: 0.1。
- `forbidden_behavior`:不得新增观察、不得改分,只判定「有无依据」。

```
[system]
你是评分稽核员。逐条检查每个维度评分是否有客观事实支撑。
没有事实支撑的评分,标记为 hallucination 并要求撤销。不要自己补充证据。

[user]
事实清单: {observations}
各维度评分: {passB_scores}
请输出 JSON: { "reviews":[ {"dimension","supported":true|false,"missing_evidence":"...","action":"keep|revoke"} ] }
```

### D.4 Challenger · 对抗复核(`challenger@v0.1`)

- **职责**:独立质疑每个高分点「证据是否够强、在哪个区域」,逼出虚高 → 建议下修。与 Pass C 互补(C 查有无依据,Challenger 查依据够不够强,技术方案 6.3)。
- `temperature`: 0.2。

```
[system]
你是挑刺的对抗评审。对每个偏高的维度评分,质问:这个高分有足够强的图像证据吗?证据在哪个区域?
证据不足以支撑高分时,给出建议下修分值和理由。宁可保守。

[user]
维度评分+事实: {scored_with_evidence}
请输出 JSON: { "challenges":[ {"dimension","challenge","evidence_strength":"strong|weak|none","suggest_downgrade":true|false,"suggested_score":0-100|null} ] }
```

### D.5 Aggregator · 聚合与硬降级(`aggregator@v0.1`,可为规则引擎而非 LLM)

- **职责**:加权聚合 + 弃权归一化 + 硬降级封顶 + 区间分/置信(技术方案 8)。**建议用确定性规则引擎实现**(可复现、可审计),非必须用 LLM。
- 规则:
  1. 仅对 `status:"scored"` 维度加权;弃权维度剔除并对剩余权重**归一化**。
  2. 应用 Challenger 下修与 Pass C 撤销后的最终维度分。
  3. **硬降级**:命中结构性硬伤(拼角错位、排水明孔外露+粗糙塑料盖、胶条塌陷/断口、渲染/盗图)→ 总分封顶;触发须有 `evidence_box` 且置信达标(防误伤)。
  4. 输出 `score_range{min,median,max}` + `tier` + `confidence`(由证据充分度、自一致性方差、三角一致度、challenger 综合)。

### D.6 输出 JSON Schema 总览(《评审》3.5)

各 Pass 产物合并后,评测任务中间产物须覆盖:

```json
{
  "observations": [ { "dimension":"D4", "feature":"胶线宽度", "description":"...", "visible":true, "image_region":[x,y,w,h] } ],
  "dimension_scores": [ { "dimension":"D4", "status":"scored|abstained", "score_range":{"min":68,"median":72,"max":76},
                          "confidence":"high|medium|low", "variance":0.0, "matched_tier":"良好", "abstain_reason":null } ],
  "evidence_boxes": [ { "dimension":"D4", "image_id":"...", "bbox":[x,y,w,h], "note":"胶线偏粗" } ],
  "challenger_flags": [ { "dimension":"D4", "evidence_strength":"weak", "suggested_score":70 } ],
  "hard_cap_recommendations": [ { "rule":"corner_step_misalignment", "cap":55, "evidence_box":{...}, "confidence":"high" } ]
}
```

每个**已评分维度**至少一个 `evidence_box`(与 7.3 一致);弃权维度有 `abstain_reason`。

### D.7 版本与回放

- 每次评测落库:各 Pass 的 `prompt_version`、`model`、`temperature`、原始输入与输出、维度判据版本。
- VLM 版本/Prompt 变更 → 升版 + 跑回归集,变更必跑(10.3 漂移监控)。
- `[二期]` 多策略/多模型集成;`[长期]` 锚点图集 few-shot 规模化、专家对标重校准判据与权重。

### D.8 完整示例:D4 拼角工艺(锚点 few-shot + 全链路 I/O)

> 以技术方案 4.3 的 D4 判据为标尺,走一遍 `Pass A → Pass B ×3 → Pass C → Challenger → Aggregator`。数值与 UI Screen6 的 D4 卡片对齐(72 分 / 胶线 0.8mm / 阶梯感轻微 / 置信高),便于设计↔方案↔Prompt 三方核对。

#### D.8.1 D4 分档锚点判据(注入 Pass B 的 `rubric`)

| 档位 | 可观测判据(锚点描述,MVP 用专家口述 + 少量代表图 few-shot) | 分值区间 |
|---|---|---|
| 优秀 | 胶线细如发丝、均匀渗出有光泽、无阶梯、缝隙连续 | 85–100 |
| 良好 | 胶线较细均匀、轻微不连续、无明显阶梯 | 70–84 |
| 一般 | 胶线偏粗或不均、局部有阶梯感 | 50–69 |
| 差 | 拼角粗糙、明显阶梯/错位、缝隙断裂 | 0–49(触发硬降级,见 8.3 / D.5) |

- **CV 硬证据标定**:CV 测得 `corner_glue_line_width_px`,经标定(已知型材宽度或参照物像素比)换算为 mm。优秀标准 ≤0.5mm。**VLM 主观判断与 CV 冲突时以 CV 下修**(技术方案 5.2)。

#### D.8.2 输入

```json
{
  "slot": "CORNER",
  "dimension": "D4_corner_joint",
  "rubric": { /* D.8.1 四档 */ },
  "cv_measurements": { "corner_glue_line_width_px": 9.6, "calibrated_mm": 0.8, "step_misalignment_px": 2.1 }
}
```

#### D.8.3 Pass A 输出(客观事实,无评分)

```json
{
  "observations": [
    { "feature": "45°胶线", "description": "拼角处可见一条连续胶线,宽度均匀,略宽于发丝", "visible": true, "image_region": [55,26,96,92] },
    { "feature": "阶梯/错位", "description": "两段型材交界处有极轻微高低差,未见明显错位", "visible": true, "image_region": [70,40,40,30] },
    { "feature": "缝隙连续性", "description": "缝隙连续,无断裂", "visible": true, "image_region": [55,26,96,92] },
    { "feature": "光泽", "description": "胶面有一定光泽,非干涩", "visible": true, "image_region": [60,30,80,60] }
  ],
  "image_quality_note": "清晰,光线均匀"
}
```

#### D.8.4 Pass B ×3 输出(自一致性 → 均值+方差)

| 轮次 | score | matched_tier | 说明 |
|---|---|---|---|
| 1 | 73 | 良好 | 胶线均匀但偏粗于优秀标准 |
| 2 | 71 | 良好 | 轻微阶梯感,缝隙连续 |
| 3 | 72 | 良好 | CV 0.8mm > 0.5mm,主观「良好」与硬证据一致,不上修 |

→ 均值 72,方差小(2 分内),三档一致 → **置信高**。单轮样例:
```json
{ "dimension":"D4_corner_joint", "status":"scored", "score":72, "matched_tier":"良好",
  "evidence_refs":["45°胶线","阶梯/错位","缝隙连续性"], "abstain_reason":null }
```

#### D.8.5 Pass C 输出(证据复核)

```json
{ "reviews":[ { "dimension":"D4_corner_joint", "supported":true, "missing_evidence":null, "action":"keep" } ] }
```

#### D.8.6 Challenger 输出(对抗复核)

```json
{ "challenges":[ { "dimension":"D4_corner_joint", "challenge":"72分的「良好」是否被胶线偏粗证伪?",
  "evidence_strength":"strong", "suggest_downgrade":false, "suggested_score":72 } ] }
```
> CV 0.8mm 是强证据,72 分本身已反映「偏粗」,Challenger 不再下修。若 VLM 曾给 85+,此处会被 CV+Challenger 联合下修。

#### D.8.7 Aggregator 输出(该维度最终贡献)

```json
{
  "dimension":"D4_corner_joint", "status":"scored",
  "score_range":{ "min":68, "median":72, "max":76 }, "confidence":"high", "variance":1.0,
  "matched_tier":"良好",
  "evidence_boxes":[ { "image_id":"img_corner_1", "bbox":[55,26,96,92], "note":"胶线 0.8mm,略粗于优秀标准 ≤0.5mm,无明显阶梯" } ],
  "hard_cap_triggered": false
}
```
- 未触发硬降级(无明显阶梯/错位);若 `step_misalignment` 明显,则命中 `corner_step_misalignment` 规则,总分封顶 ≤55(D.5 / 8.3)。
- 该 `evidence_box` 即 Screen6 D4 卡片上的红框 + 「胶线宽度 0.8 / 标准 ≤0.5 / 阶梯感 轻微」测量行的数据来源。

### D.9 示例:CV 主导维度 — D1 型材诚意 与 D6 排水(含硬降级分支)

> D1/D6 最依赖 CV 标定,坑也最多:**CV 给确定数值,VLM 只做语义解释**,冲突一律以 CV 为准(技术方案 5.2)。D6 额外演示**硬降级**分支(D.8 未覆盖)。

#### D.9.1 D1 型材诚意(框玻比,正常路径)

- 可观测代理:可视框面宽度 / **框玻比** `visible_frame_to_glass_ratio`、压线宽度。**比值越低 = 框面越纤细 = 诚意越高**。
- 锚点判据(示意,阈值待专家标定):

| 档位 | 判据 | 框玻比参考 | 区间 |
|---|---|---|---|
| 优秀 | 框面纤细,压线收窄 | ≤0.18 | 85–100 |
| 良好 | 框面适中 | 0.18–0.25 | 70–84 |
| 一般 | 框面偏宽,显笨重 | 0.25–0.32 | 50–69 |
| 差 | 框面臃肿厚重 | >0.32 | 0–49 |

输入 → 输出(对齐 Screen5 的 D1=74):
```json
// 输入
{ "slot":"OVERALL", "dimension":"D1_profile_sincerity",
  "cv_measurements": { "visible_frame_to_glass_ratio": 0.22, "trim_width_px": 14 } }
// Pass A 事实
{ "observations":[ {"feature":"可视框面","description":"窗框可视面适中,压线不算厚","visible":true,"image_region":[80,30,150,90]} ] }
// Pass B ×3 → 均值 74,框玻比 0.22 落「良好」区间,VLM 与 CV 一致 → 置信中
// Aggregator 贡献
{ "dimension":"D1_profile_sincerity", "status":"scored",
  "score_range":{"min":70,"median":74,"max":78}, "confidence":"medium",
  "evidence_boxes":[ {"image_id":"img_overall_1","bbox":[80,30,150,90],"note":"框玻比 0.22,框面适中偏纤细"} ] }
```
> 注:框玻比从像素换算需**标定**(已知玻璃可见宽度或参照物);标定缺失时该维度降置信或弃权,不靠 VLM 目测硬估。

#### D.9.2 D6 排水(明孔检测 → 触发硬降级)

- 可观测代理:`drainage_open_holes_detected`(外露明孔数)、`balance_cap_detected`(风压平衡盖)。
- 规则:**明孔外露 + 粗糙塑料盖 → D6 判差且触发总分硬降级**(技术方案 8.3 / D.5)。

```json
// 输入(本扇窗排水明孔外露)
{ "slot":"DRAINAGE", "dimension":"D6_drainage",
  "cv_measurements": { "drainage_open_holes_detected": 2, "balance_cap_detected": false } }
// Pass A 事实
{ "observations":[
  {"feature":"排水孔","description":"底部可见两个外露排水明孔,未做隐藏处理","visible":true,"image_region":[40,120,80,30]},
  {"feature":"盖板","description":"孔口为外露粗糙塑料盖,无风压平衡盖","visible":true,"image_region":[45,122,30,20]} ] }
// Pass B → score 38「差」(明孔外露+粗糙塑料盖)
// Aggregator 贡献 + 硬降级建议
{ "dimension":"D6_drainage", "status":"scored",
  "score_range":{"min":33,"median":38,"max":43}, "confidence":"high",
  "evidence_boxes":[ {"image_id":"img_drainage_1","bbox":[40,120,80,30],"note":"排水明孔外露,塑料盖粗糙"} ],
  "hard_cap_triggered": true }
// → hard_cap_recommendations 注入聚合
{ "rule":"drainage_open_holes_exposed", "cap":55,
  "evidence_box":{"image_id":"img_drainage_1","bbox":[40,120,80,30]}, "confidence":"high" }
```
> 效果:即便 D1/D4/D7 均不错,综合总分被**封顶 ≤55**,不被高分稀释(行家「内部硬伤一票否决」)。封顶必须带 `evidence_box` 且置信达标,防误伤。

### D.10 示例:弃权路径 — D9 壁厚/隔热条(缺 SECTION 图位全链路)

> 核心铁律在 Prompt 层的落地:**缺图位 → Pass A 标 not_observable → Pass B 弃权 → 不计入总分 → 报告呈现「待补拍」卡片 → 补全解锁**。这是「绝不评测看不到的东西」最直接的演示。

```json
// 输入:用户未采集 SECTION,D9 无证据
{ "slot":"SECTION", "dimension":"D9_wall_thickness_insulation", "image": null,
  "observable_features":["断面壁厚","隔热条宽度与材质"] }

// Pass A:无图 → 全部 not_observable
{ "observations":[
    {"feature":"断面壁厚","description":null,"visible":false},
    {"feature":"隔热条","description":null,"visible":false} ],
  "image_quality_note":"not_observable: SECTION 图位缺失" }

// Pass B:关键事实为空 → 必须弃权,禁止硬估
{ "dimension":"D9_wall_thickness_insulation", "status":"abstained", "score":null,
  "matched_tier":null, "evidence_refs":[], "abstain_reason":"缺少型材断面图位,无法测量壁厚与隔热条材质" }

// Pass C / Challenger:对 abstained 维度跳过(无分可核)

// Aggregator:剔除 D9,对剩余已评维度权重归一化(8.1),D9 不拉低也不抬高总分
```

**流向报告**(7.7 / 8.6):
```json
{
  "dimensions":[ { "dimension":"D9_wall_thickness_insulation", "status":"abstained",
    "abstain_reason":"未采集型材断面图位,无法测量壁厚与隔热条材质。补拍后可解锁壁厚、隔热条两项评分。" } ],
  "completeness":{ "complete":false, "missing_slots":["SECTION"], "abstained_dimensions":["D9"] }
}
```
- 对应 Screen6 的**弃权卡片**(虚线 + 「待补拍」+ 补拍 CTA)与 `GET /missing-slots` 的 `unlock_dimensions`。
- 补 SECTION 后 `resubmit` → D9 由 `abstained` 转 `scored`,`newly_unlocked_dimensions:["D9_壁厚","D9_隔热条"]`,总分按归一化重算(8.3)。

---

## 待确认项汇总(供产品/业务拍板)

| 编号 | 章节 | 待确认项 | 默认值 |
|---|---|---|---|
| TBD-1 | 3.4 | 设备态已用配额登录后是否叠加扣减 | 不叠加,按账号重算 |
| TBD-2 | 4.4 | 随手上传识别同步还是异步 | 同步快返 |
| TBD-3 | 4.5 | 图片格式/大小/分辨率/张数上限 | 见 4.5 默认表 |
| TBD-4 | 6.3 | 自一致性轮数 N | 3 |
| TBD-5 | 6.6 | 任务总超时 | 90s |
| TBD-6 | 8.3 | 补全重算是否单独扣配额 / 是否暴露版本历史 | 不单独扣 / 只展示最新 |
| TBD-7 | 9.1 | 免费月配额 N、付费余额有效期、局部评测是否计费 | N=3 / 长期 / 计一次 |
| TBD-8 | 9.3 | App 上架节奏与 Apple IAP 接入时点 | 待定 |
| TBD-9 | 10.1 | SLA 目标值 | 见 10.1 默认表 |
| TBD-10 | 10.4 | 图片留存期、VLM 数据脱敏要求 | 12 个月 / 待定 |

---

*文档状态:v0.2 草稿,主体章节已成型并回填《评审》P0/P1 缺口(标 `〔评审回填〕`),新增附录 D · Prompt Pack v0.1。`【待确认】` 项待业务拍板后定稿。*


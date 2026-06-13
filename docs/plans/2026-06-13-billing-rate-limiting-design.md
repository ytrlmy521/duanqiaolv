# 计费支付 + 防刷限流 设计文档

> 日期 2026-06-13 ｜ 能力域:PRD §9（配额计费与防刷限流）｜ 状态:已对齐,待出 writing-plans 计划 6
> 真值源:`窗鉴-PRD-功能需求文档.md` §9 + 附录 A/B.3 + §11.2 错误码;`contracts/openapi.yaml`（billing 端点已定义）。

## 1. 背景与范围

「窗鉴」后端计费模型已确认:**每月免费 N=3 次 → 用尽购买次数包 → 每次完整检测扣 1 次**。计划 3 已落地配额骨架(预占/确认/释放、月配额、钱包流水、`GET /quota`)。本设计覆盖 §9 剩余两块:

1. **商业化闭环**:商品目录 / 下单 / 支付回调入账 / 流水查询(F9.1–F9.4)。
2. **防刷限流**:SMS、匿名签发、评测并发/频率、上传 —— 开放真实 VLM 的成本红线(§9.4)。

**决策(brainstorming 已定):**
- 范围:计费支付 + 防刷限流**合一份计划**(§9 全做)。
- 支付深度:`PaymentClient` **接缝 + Mock**,真实 WxPay/IAP 留二期(与 MockOss/MockWechat/Stub VLM 一致)。
- 限流阈值:**保守护成本**初值(全部可配)。
- 商品来源:Flyway 种子 `product` 表(非 config),`GET /products` 查库。
- 渠道:`PaymentClient` 渠道注册表,Mock 覆盖 wechat/apple/alipay 全枚举。

**非目标(二期):** 真实 WxPay v3 / Apple IAP 票据校验、退款(F9.5)、设备指纹、风控打标、盗图比对。

## 2. 现状与缺口

**已落地(计划 3):** `QuotaService`(reserve/confirm/release + 月配额 + `wallet_txn` + snapshot)、`GET /quota`(含 `reserved_count`)、`quota_account`/`wallet_txn` 表、`QuotaReservationStore`(Redis Lua + 内存测试)。评测引擎已在状态边界调 reserve/confirm/release。

**契约已定义(无需改 `contracts/`):** `GET /products`、`POST /orders`、`POST /payments/callback/{channel}`、`GET /wallet/transactions` + `Product`/`Order`/`WalletTxn` schema。

**缺口:** 商品/订单/支付回调/流水查询的实体与服务;`PaymentClient` 抽象;`RateLimiter` 抽象与四类限流接入;`ErrorCode` 新增 4 个码。

## 3. 架构(接缝 + 可注入)

```
[Controller] ─→ [BillingService]      ─→ [PaymentClient(接缝)] ─Mock/真实(二期)→ 渠道
            └─→ [RateLimitGuard]      ─→ [RateLimiter(接缝)]   ─Redis Lua/内存(测试)
            └─→ [QuotaService(已有)]  ─→ paid_balance 入账
```

- **`PaymentClient`**(按渠道):`prepay(PurchaseOrder)→PayParams`、`verify(channel, rawBody)→PaymentVerifyResult{outTradeNo, success}`。`MockPaymentClient` 确定性可测,真实实现 `@ConditionalOnMissingBean` 后置。
- **`RateLimiter`**:`tryAcquire(key, limit, windowSeconds)→boolean`。真实 `RedisRateLimiter`(Lua 滑动窗口,复用栈内 Redis);测试 `InMemoryRateLimiter`(`@Primary`,沿用 `QuotaReservationStore` pattern)。

## 4. 数据模型(Flyway V3)

```sql
create table product (
    product_id varchar(40) primary key,
    title varchar(100) not null,
    credits int not null,
    amount_fen int not null,
    active boolean not null default true,
    sort int not null default 0
);
-- 种子数据(MVP 商品)
insert into product values ('p10','10 次包',10,1990,true,1),('p50','50 次包',50,8990,true,2);

create table purchase_order (
    order_id varchar(40) primary key,
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    product_id varchar(40) not null,
    channel varchar(10) not null,
    amount_fen int not null,
    credits int not null,
    status varchar(12) not null,          -- created | paid | refunded
    out_trade_no varchar(64),
    paid_at timestamp with time zone,
    created_at timestamp with time zone not null default current_timestamp
);
create index idx_order_owner on purchase_order(owner_type, owner_id, created_at desc);
create unique index uk_order_out_trade_no on purchase_order(out_trade_no);
```

- **`wallet_txn`**(复用):新增 `purchase` 类型(充值 `amount=+credits`,`ref_assessment` 复用为订单引用或留空)。
- **`quota_account.paid_balance`**(复用):支付成功 `+= credits`(走 `QuotaService` 新增 `topUp` 方法,保持配额账户单一写入口)。

## 5. 数据流

```
GET /products
  → 查 product(active=true) 按 sort → 列表

POST /orders {product_id, channel}
  → 校验商品存在/active
  → 建 purchase_order(status=created, out_trade_no=生成)
  → PaymentClient.prepay(order) → PayParams
  → 返回 Order + pay_params

POST /payments/callback/{channel}   (免鉴权,按签名校验)
  → PaymentClient.verify(channel, rawBody) → {outTradeNo, success}
  → 按 out_trade_no 查 order:
      · order 不存在 → 404
      · order.status == paid → 200 no-op(幂等)
      · order.status == created 且 success → 事务{ status=paid, paid_at; QuotaService.topUp(owner, credits); wallet_txn(purchase, +credits, order) } → 200

GET /wallet/transactions
  → 查 wallet_txn(owner) 倒序 → 列表(consume/purchase/reserve/release)
```

**幂等(PRD 9.6 验收项):** 回调以 `purchase_order.status` 把关,`created→paid` 仅一次;`paid` 重复到达直接 200 no-op,余额只加一次。`out_trade_no` 唯一索引兜底防并发重复入账。

## 6. 防刷限流(保守阈值,全部可配 `ratelimit.*`)

| 触发点 | 键 | 阈值 | 错误码(429) |
|---|---|---|---|
| `POST /auth/sms-code` | `sms:phone:{phone}` + `sms:ip:{ip}` | 5 条/小时 | `SMS_RATE_LIMITED` |
| `POST /auth/anonymous` | `anon:ip:{ip}` | 10 个/小时 | `RATE_LIMITED` |
| `submit` 并发 | owner 进行中任务数 | ≤ 1 | `CONCURRENT_LIMIT_EXCEEDED` |
| `submit` 频率 | `submit:owner:{owner}` | 10 次/小时 | `RATE_LIMITED` |
| 上传登记 | `upload:owner:{owner}` 60 次/小时 + 单评测图数 ≤ 上限 | — | `UPLOAD_LIMIT_EXCEEDED` |
| 单设备免费额度 | 月配额 N=3 兜住;设备指纹留二期 | — | (由 `QUOTA_EXCEEDED` 覆盖) |

- **并发评测**:`submit` 时查 owner 处于 `QUEUED..AGGREGATING` 的任务数,>0 则 `CONCURRENT_LIMIT_EXCEEDED`(`reservedCount` 或库查均可,设计用库查精确)。
- **接入方式**:限流在各 Service 方法入口显式调 `RateLimiter`(不做全局拦截器,避免误伤读接口);IP 由 controller 传入。
- **`ErrorCode` 新增**:`CONCURRENT_LIMIT_EXCEEDED`(429)、`UPLOAD_LIMIT_EXCEEDED`(429)、`SMS_RATE_LIMITED`(429)、`IDEMPOTENT_CONFLICT`(409)。

## 7. 错误处理

- 配额不足:`reserve` 已抛 `QUOTA_EXCEEDED`(402),不变。
- 商品不存在/下架:`POST /orders` → 404 `NOT_FOUND`。
- 回调验签失败:`PaymentClient.verify` 返回 `success=false` → 不入账,返回 200(渠道要求 ack)或按渠道约定;订单不存在 → 404。
- 限流:统一 429 + 细分 code(§6),前端按 code 给文案(PRD 9.7)。
- 所有外部副作用(入账)在单事务内,失败回滚;`out_trade_no` 唯一约束防并发双入账。

## 8. 测试策略(全 TDD,纯 stub 确定性)

- **商品**:IT `GET /products` 返回种子商品(active 过滤、sort 排序)。
- **下单**:单测/IT `POST /orders` 建单 + `MockPaymentClient.prepay` 返回确定性 `pay_params`;商品不存在 → 404。
- **回调幂等(核心)**:IT 调两次 `POST /payments/callback/wechat` → `paid_balance` 只 +credits 一次、`wallet_txn(purchase)` 只一条;`GET /quota` 反映入账。
- **流水**:IT `GET /wallet/transactions` 含 purchase + consume。
- **限流**:IT 超 SMS 5 次 → 429 `SMS_RATE_LIMITED`;并发第 2 次 submit → 429 `CONCURRENT_LIMIT_EXCEEDED`;超匿名签发 → 429 `RATE_LIMITED`;超上传 → 429 `UPLOAD_LIMIT_EXCEEDED`。用 `InMemoryRateLimiter` + 低阈值配置确定性触发。
- **边界**:真实 WxPay/IAP 验签与预下单留二期,只在 README 与计划边界说明;`MockPaymentClient` 不代表真实签名安全。

## 9. 诚实边界(MVP)

- 支付为 Mock 接缝,**不接真实资金链路**;真实 WxPay v3/Apple IAP(商户资质、证书、验签、预下单)二期。
- 退款(F9.5)二期。
- 设备指纹/风控打标二期;MVP 防批量靠匿名签发限流 + 月配额。
- 限流阈值为 MVP 保守初值,经 `ratelimit.*` 可配,上线按真实成本/体验调。

## 10. 文件改动总览(供 writing-plans 拆任务)

**新增:** `billing/`(`entity/Product`、`entity/PurchaseOrder`、`mapper/*`、`dto/*`、`service/BillingService`、`controller/BillingController`)、`infra/PaymentClient` + `PaymentDtos` + `MockPaymentClient`、`infra/RateLimiter` + `RedisRateLimiter` + `config/RateLimitProperties`、`db/migration/V3__billing_ratelimit.sql`。
**修改:** `common/ErrorCode`(4 码)、`quota/service/QuotaService`(`topUp`)、`auth/...`(sms-code 限流接入)、`assessment/service/AssessmentService`(submit 并发/频率、上传限流)、`AbstractApiIT`(注入 `InMemoryRateLimiter` + `MockPaymentClient` 已是默认)、`application.yml`(`ratelimit.*`)。
**前置:** 本地 JDK 17(当前机器 JDK 11 编译失败);建议计划 3 已落地基础上执行(本设计基于其骨架)。

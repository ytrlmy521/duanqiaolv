# 计费支付 + 防刷限流轨 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 落地 PRD §9 剩余两块——商业化闭环（商品/下单/支付回调入账/流水）与防刷限流（SMS/匿名签发/评测并发与频率/上传），支付走 `PaymentClient` 接缝 + Mock，限流走 `RateLimiter` 接缝 + Redis。

**Architecture:** 两条新接缝（`PaymentClient`/`RateLimiter`）沿用项目既有「接缝 + 可注入 Mock/内存实现」pattern（MockOss/QuotaReservationStore）。支付为 Mock，真实 WxPay/IAP 后置二期；限流真实用 Redis 固定窗口（复用栈内 Redis），测试用 `InMemoryRateLimiter`。商品/订单走新表（Flyway V3），支付入账复用 `QuotaService` 单一写入口（新增 `topUp`），回调以订单状态把关幂等。

**Tech Stack:** Java 17 · Spring Boot 3.3.5 · MyBatis-Plus · Flyway · Redis（StringRedisTemplate + Lua）· JUnit5/AssertJ · H2(测试)。**真值源**：`窗鉴-PRD-功能需求文档.md` §9 + 附录 A/B.3 + §11.2；`contracts/openapi.yaml`（billing 端点已定义，无需改契约）；设计文档 `docs/plans/2026-06-13-billing-rate-limiting-design.md`。

**关键约束：** 支付回调**幂等**（重复到达余额只加一次，PRD 9.6）；失败/打回/不可鉴定**不扣配额**（计划 4 已实现，本轨不动）；限流四类细分 429（PRD 9.7）。

**诚实边界（MVP）：** 支付为 Mock 接缝，**不接真实资金链路**；真实 WxPay v3/Apple IAP 验签与预下单、退款（F9.5）、设备指纹/风控二期。限流阈值为保守初值（`ratelimit.*` 可配）。

---

## File Structure

新增集中在 `services/api/src/main/java/com/chuangjian/api/billing/`（计费域）与 `infra/`（接缝）：

| 文件 | 职责 |
|---|---|
| `infra/PaymentDtos.java` | 支付值对象（PayParams/PaymentVerifyResult） |
| `infra/PaymentClient.java` | 支付接缝（prepay/verify，接口） |
| `infra/MockPaymentClient.java` | Mock 支付实现（确定性，全渠道） |
| `infra/RateLimiter.java` | 限流接缝（tryAcquire，接口） |
| `infra/RedisRateLimiter.java` | 真实限流（Redis 固定窗口 Lua） |
| `billing/config/RateLimitProperties.java` | `ratelimit.*` 配置 |
| `billing/entity/Product.java` `entity/PurchaseOrder.java` | 商品 / 订单实体 |
| `billing/mapper/ProductMapper.java` `mapper/PurchaseOrderMapper.java` | Mapper |
| `billing/dto/ProductVO.java` `dto/OrderVO.java` `dto/WalletTxnVO.java` `dto/CreateOrderRequest.java` | 出入参 VO |
| `billing/service/BillingService.java` | 商品/下单/回调入账/流水 |
| `billing/controller/BillingController.java` | `GET /products`、`POST /orders`、`POST /payments/callback/{channel}`、`GET /wallet/transactions` |
| `resources/db/migration/V3__billing_ratelimit.sql` | product/purchase_order 表 + 商品种子 |

修改：`common/ErrorCode.java`（+4 码）、`quota/service/QuotaService.java`（+`topUp`）、`auth/controller/AuthController.java` + `auth/service/AuthService.java`（SMS/匿名限流）、`assessment/controller/AssessmentController.java` + `assessment/service/AssessmentService.java`（submit 并发/频率、上传限流）、`AbstractApiIT.java`（注入 `InMemoryRateLimiter`）、`application.yml` + `application-test.yml`（`ratelimit.*`）。

---

## Phase A — 接缝：支付与限流

### Task 1: PaymentClient 接缝 + Mock 实现

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/infra/PaymentDtos.java`
- Create: `services/api/src/main/java/com/chuangjian/api/infra/PaymentClient.java`
- Create: `services/api/src/main/java/com/chuangjian/api/infra/MockPaymentClient.java`
- Test: `services/api/src/test/java/com/chuangjian/api/infra/MockPaymentClientTest.java`

- [ ] **Step 1: 写失败测试**

```java
package com.chuangjian.api.infra;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MockPaymentClientTest {

    private final MockPaymentClient client = new MockPaymentClient(new ObjectMapper());

    @Test
    void prepayReturnsParamsCarryingOutTradeNo() {
        PaymentDtos.PayParams params = client.prepay("wechat", "ord_1", "wx_trade_1", 1990);
        assertThat(params.params().get("out_trade_no")).isEqualTo("wx_trade_1");
    }

    @Test
    void verifyParsesSuccessfulCallback() {
        String body = "{\"out_trade_no\":\"wx_trade_1\",\"success\":true}";
        PaymentDtos.PaymentVerifyResult result = client.verify("wechat", body);
        assertThat(result.outTradeNo()).isEqualTo("wx_trade_1");
        assertThat(result.success()).isTrue();
    }

    @Test
    void verifyParsesFailedCallback() {
        String body = "{\"out_trade_no\":\"wx_trade_2\",\"success\":false}";
        PaymentDtos.PaymentVerifyResult result = client.verify("wechat", body);
        assertThat(result.success()).isFalse();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=MockPaymentClientTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写实现**

`PaymentDtos.java`：

```java
package com.chuangjian.api.infra;

import java.util.Map;

/** 支付接缝值对象。 */
public final class PaymentDtos {

    private PaymentDtos() {
    }

    /** 拉起支付所需参数（透传给前端;Mock 返回确定性结构）。 */
    public record PayParams(Map<String, Object> params) {
    }

    /**
     * 回调验签结果。
     *
     * @param outTradeNo 渠道交易号（对应订单 out_trade_no）
     * @param success 支付是否成功
     */
    public record PaymentVerifyResult(String outTradeNo, boolean success) {
    }
}
```

`PaymentClient.java`：

```java
package com.chuangjian.api.infra;

/** 支付接缝。真实渠道（WxPay/IAP）后置二期,MVP 用 Mock。 */
public interface PaymentClient {

    /**
     * 预下单,返回拉起支付参数。
     *
     * @param channel 渠道 wechat|apple|alipay
     * @param orderId 业务订单号
     * @param outTradeNo 渠道交易号
     * @param amountFen 金额（分）
     * @return 支付参数
     */
    PaymentDtos.PayParams prepay(String channel, String orderId, String outTradeNo, int amountFen);

    /**
     * 校验渠道异步回调并解析交易号与结果。
     *
     * @param channel 渠道
     * @param rawBody 回调原始报文
     * @return 验签结果
     */
    PaymentDtos.PaymentVerifyResult verify(String channel, String rawBody);
}
```

`MockPaymentClient.java`：

```java
package com.chuangjian.api.infra;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Mock 支付（MVP）。prepay 返回确定性参数;verify 直接信任报文中的 success 字段。
 * 不代表真实签名安全,真实 WxPay/IAP 验签留二期。
 */
@Component
@ConditionalOnMissingBean(PaymentClient.class)
public class MockPaymentClient implements PaymentClient {

    private final ObjectMapper objectMapper;

    public MockPaymentClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public PaymentDtos.PayParams prepay(String channel, String orderId, String outTradeNo, int amountFen) {
        return new PaymentDtos.PayParams(Map.of(
                "channel", channel,
                "order_id", orderId,
                "out_trade_no", outTradeNo,
                "amount_fen", amountFen,
                "mock", true));
    }

    @Override
    public PaymentDtos.PaymentVerifyResult verify(String channel, String rawBody) {
        try {
            JsonNode node = objectMapper.readTree(rawBody);
            return new PaymentDtos.PaymentVerifyResult(
                    node.path("out_trade_no").asText(),
                    node.path("success").asBoolean(false));
        } catch (Exception exception) {
            throw new IllegalArgumentException("非法支付回调报文", exception);
        }
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=MockPaymentClientTest test`
Expected: 3 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/infra/PaymentDtos.java \
        services/api/src/main/java/com/chuangjian/api/infra/PaymentClient.java \
        services/api/src/main/java/com/chuangjian/api/infra/MockPaymentClient.java \
        services/api/src/test/java/com/chuangjian/api/infra/MockPaymentClientTest.java
git commit -m "feat(billing): PaymentClient seam with mock impl"
```

---

### Task 2: RateLimiter 接缝 + Redis 实现 + 测试内存实现接线

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/infra/RateLimiter.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/config/RateLimitProperties.java`
- Create: `services/api/src/main/java/com/chuangjian/api/infra/RedisRateLimiter.java`
- Modify: `services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java`（加 `InMemoryRateLimiter` `@Primary` + 静态类）
- Modify: `services/api/src/main/resources/application.yml` 与 `src/test/resources/application-test.yml`（`ratelimit.*`）
- Test: `services/api/src/test/java/com/chuangjian/api/infra/InMemoryRateLimiterTest.java`

- [ ] **Step 1: 写失败测试（内存限流窗口语义）**

```java
package com.chuangjian.api.infra;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class InMemoryRateLimiterTest {

    private final RateLimiter limiter = new AbstractApiIT.InMemoryRateLimiter();

    @Test
    void allowsUpToLimitThenBlocks() {
        for (int i = 0; i < 3; i++) {
            assertThat(limiter.tryAcquire("k1", 3, 3600)).isTrue();
        }
        assertThat(limiter.tryAcquire("k1", 3, 3600)).isFalse();
    }

    @Test
    void separateKeysCountIndependently() {
        assertThat(limiter.tryAcquire("a", 1, 3600)).isTrue();
        assertThat(limiter.tryAcquire("a", 1, 3600)).isFalse();
        assertThat(limiter.tryAcquire("b", 1, 3600)).isTrue();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=InMemoryRateLimiterTest test`
Expected: 编译失败 / `RateLimiter`、`InMemoryRateLimiter` 不存在。

- [ ] **Step 3: 写实现与接线**

`RateLimiter.java`：

```java
package com.chuangjian.api.infra;

/** 限流接缝。真实用 Redis 固定窗口,测试用内存实现。 */
public interface RateLimiter {

    /**
     * 在窗口内尝试获取一次配额。
     *
     * @param key 限流键
     * @param limit 窗口内允许次数
     * @param windowSeconds 窗口秒数
     * @return true 放行,false 超限
     */
    boolean tryAcquire(String key, int limit, int windowSeconds);
}
```

`RateLimitProperties.java`（保守初值，PRD 9.4 / 设计 §6）：

```java
package com.chuangjian.api.billing.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** 防刷限流阈值（ratelimit.*）。MVP 保守初值,可配。 */
@Data
@Component
@ConfigurationProperties(prefix = "ratelimit")
public class RateLimitProperties {

    /** SMS 验证码:单号/单 IP 每小时条数。 */
    private int smsPerHour = 5;

    /** 匿名签发:单 IP 每小时个数。 */
    private int anonPerHour = 10;

    /** 评测发起:单账号每小时次数。 */
    private int submitPerHour = 10;

    /** 评测并发:单账号进行中任务上限。 */
    private int submitConcurrentMax = 1;

    /** 上传登记:单账号每小时次数。 */
    private int uploadPerHour = 60;

    /** 单次评测图片数上限。 */
    private int maxImagesPerAssessment = 12;
}
```

`RedisRateLimiter.java`（固定窗口：首次 INCR 设 EXPIRE）：

```java
package com.chuangjian.api.infra;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.util.List;

/** Redis 固定窗口限流。Lua 原子:计数 +1,首次设过期,超阈值返回 0。 */
@Component
@ConditionalOnMissingBean(RateLimiter.class)
public class RedisRateLimiter implements RateLimiter {

    private static final String SCRIPT = """
            local current = redis.call('INCR', KEYS[1])
            if current == 1 then
              redis.call('EXPIRE', KEYS[1], ARGV[2])
            end
            if current > tonumber(ARGV[1]) then
              return 0
            end
            return 1
            """;

    private final StringRedisTemplate redis;
    private final DefaultRedisScript<Long> script;

    public RedisRateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
        this.script = new DefaultRedisScript<>(SCRIPT, Long.class);
    }

    @Override
    public boolean tryAcquire(String key, int limit, int windowSeconds) {
        Long result = redis.execute(script, List.of("ratelimit:" + key),
                String.valueOf(limit), String.valueOf(windowSeconds));
        return result != null && result == 1L;
    }
}
```

`AbstractApiIT.java`：在 `TestInfraConfiguration` 增加：

```java
        @Bean
        @Primary
        RateLimiter rateLimiter() {
            return new InMemoryRateLimiter();
        }
```

并在 `AbstractApiIT` 内新增静态类（固定窗口内存实现，测试用）：

```java
    public static class InMemoryRateLimiter implements com.chuangjian.api.infra.RateLimiter {
        private final java.util.concurrent.ConcurrentHashMap<String, Integer> counts = new java.util.concurrent.ConcurrentHashMap<>();

        @Override
        public boolean tryAcquire(String key, int limit, int windowSeconds) {
            int current = counts.merge(key, 1, Integer::sum);
            return current <= limit;
        }
    }
```

（在 `AbstractApiIT` 顶部 import `com.chuangjian.api.infra.RateLimiter`。）

`application.yml` 追加（主配置，保守默认）：

```yaml
ratelimit:
  sms-per-hour: ${RL_SMS:5}
  anon-per-hour: ${RL_ANON:10}
  submit-per-hour: ${RL_SUBMIT:10}
  submit-concurrent-max: ${RL_CONCURRENT:1}
  upload-per-hour: ${RL_UPLOAD:60}
  max-images-per-assessment: ${RL_IMAGES:12}
```

`application-test.yml` 追加（**宽松默认，避免既有 IT 被限流误伤**；并发上限也放宽，专项测试再覆盖）：

```yaml
ratelimit:
  sms-per-hour: 100000
  anon-per-hour: 100000
  submit-per-hour: 100000
  submit-concurrent-max: 100000
  upload-per-hour: 100000
  max-images-per-assessment: 100000
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=InMemoryRateLimiterTest test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/infra/RateLimiter.java \
        services/api/src/main/java/com/chuangjian/api/billing/config/RateLimitProperties.java \
        services/api/src/main/java/com/chuangjian/api/infra/RedisRateLimiter.java \
        services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java \
        services/api/src/main/resources/application.yml \
        services/api/src/test/resources/application-test.yml \
        services/api/src/test/java/com/chuangjian/api/infra/InMemoryRateLimiterTest.java
git commit -m "feat(billing): RateLimiter seam (Redis + in-memory test)"
```

---

## Phase B — 商业化闭环

### Task 3: V3 迁移 + 商品/订单实体 + 错误码

**Files:**
- Create: `services/api/src/main/resources/db/migration/V3__billing_ratelimit.sql`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/entity/Product.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/entity/PurchaseOrder.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/mapper/ProductMapper.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/mapper/PurchaseOrderMapper.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/common/ErrorCode.java`
- Test: `services/api/src/test/java/com/chuangjian/api/billing/BillingPersistenceIT.java`

- [ ] **Step 1: 写失败测试（种子商品可查 + 订单可写读）**

```java
package com.chuangjian.api.billing;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.billing.entity.Product;
import com.chuangjian.api.billing.entity.PurchaseOrder;
import com.chuangjian.api.billing.mapper.ProductMapper;
import com.chuangjian.api.billing.mapper.PurchaseOrderMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class BillingPersistenceIT extends AbstractApiIT {

    @Autowired
    private ProductMapper productMapper;

    @Autowired
    private PurchaseOrderMapper purchaseOrderMapper;

    @Test
    void seedProductsExist() {
        assertThat(productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getActive, true))).isGreaterThanOrEqualTo(2);
    }

    @Test
    void orderRoundTrips() {
        PurchaseOrder order = new PurchaseOrder();
        order.setOrderId("ord_1");
        order.setOwnerType("device");
        order.setOwnerId("d_1");
        order.setProductId("p10");
        order.setChannel("wechat");
        order.setAmountFen(1990);
        order.setCredits(10);
        order.setStatus("created");
        order.setOutTradeNo("wx_trade_1");
        order.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        purchaseOrderMapper.insert(order);

        PurchaseOrder loaded = purchaseOrderMapper.selectById("ord_1");
        assertThat(loaded.getStatus()).isEqualTo("created");
        assertThat(loaded.getOutTradeNo()).isEqualTo("wx_trade_1");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=BillingPersistenceIT test`
Expected: 失败——表/类型不存在。

- [ ] **Step 3: 写迁移、实体、错误码**

`V3__billing_ratelimit.sql`：

```sql
create table product (
    product_id varchar(40) primary key,
    title varchar(100) not null,
    credits int not null,
    amount_fen int not null,
    active boolean not null default true,
    sort int not null default 0
);

insert into product (product_id, title, credits, amount_fen, active, sort) values
    ('p10', '10 次包', 10, 1990, true, 1),
    ('p50', '50 次包', 50, 8990, true, 2);

create table purchase_order (
    order_id varchar(40) primary key,
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    product_id varchar(40) not null,
    channel varchar(10) not null,
    amount_fen int not null,
    credits int not null,
    status varchar(12) not null,
    out_trade_no varchar(64),
    paid_at timestamp with time zone,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_order_owner on purchase_order(owner_type, owner_id, created_at desc);
create unique index uk_order_out_trade_no on purchase_order(out_trade_no);
```

`Product.java`：

```java
package com.chuangjian.api.billing.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

/** 次数包商品（F9.1）。 */
@Data
@TableName("product")
public class Product {

    @TableId
    private String productId;

    private String title;

    private Integer credits;

    private Integer amountFen;

    private Boolean active;

    private Integer sort;
}
```

`PurchaseOrder.java`：

```java
package com.chuangjian.api.billing.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 购买订单（F9.2/F9.3）。status: created|paid|refunded。 */
@Data
@TableName("purchase_order")
public class PurchaseOrder {

    @TableId
    private String orderId;

    private String ownerType;

    private String ownerId;

    private String productId;

    private String channel;

    private Integer amountFen;

    private Integer credits;

    private String status;

    private String outTradeNo;

    private OffsetDateTime paidAt;

    private OffsetDateTime createdAt;
}
```

`ProductMapper.java` / `PurchaseOrderMapper.java`：

```java
package com.chuangjian.api.billing.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.billing.entity.Product;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface ProductMapper extends BaseMapper<Product> {
}
```

```java
package com.chuangjian.api.billing.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.billing.entity.PurchaseOrder;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface PurchaseOrderMapper extends BaseMapper<PurchaseOrder> {
}
```

`ErrorCode.java`：在 `RATE_LIMITED` 后插入 4 个码：

```java
    IDEMPOTENT_CONFLICT(HttpStatus.CONFLICT, "重复提交"),
    CONCURRENT_LIMIT_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "有任务进行中,请稍候"),
    UPLOAD_LIMIT_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "上传过于频繁或图片过多"),
    SMS_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "验证码发送过于频繁"),
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=BillingPersistenceIT test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/resources/db/migration/V3__billing_ratelimit.sql \
        services/api/src/main/java/com/chuangjian/api/billing/entity/Product.java \
        services/api/src/main/java/com/chuangjian/api/billing/entity/PurchaseOrder.java \
        services/api/src/main/java/com/chuangjian/api/billing/mapper/ProductMapper.java \
        services/api/src/main/java/com/chuangjian/api/billing/mapper/PurchaseOrderMapper.java \
        services/api/src/main/java/com/chuangjian/api/common/ErrorCode.java \
        services/api/src/test/java/com/chuangjian/api/billing/BillingPersistenceIT.java
git commit -m "feat(billing): product/order schema, seed data, error codes"
```

---

### Task 4: 商品列表 + 下单

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/billing/dto/ProductVO.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/dto/OrderVO.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/dto/CreateOrderRequest.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/service/BillingService.java`
- Create: `services/api/src/main/java/com/chuangjian/api/billing/controller/BillingController.java`
- Test: `services/api/src/test/java/com/chuangjian/api/billing/BillingOrderIT.java`

- [ ] **Step 1: 写失败测试**

```java
package com.chuangjian.api.billing;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class BillingOrderIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders auth() {
        Map body = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth((String) body.get("access_token"));
        return headers;
    }

    @Test
    void listsActiveProducts() {
        ResponseEntity<List> response = http.exchange("/products", HttpMethod.GET,
                new HttpEntity<>(auth()), List.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isNotEmpty();
        Map first = (Map) response.getBody().get(0);
        assertThat(first).containsKeys("product_id", "credits", "amount_fen");
    }

    @Test
    void createsOrderWithPayParams() {
        ResponseEntity<Map> response = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "p10", "channel", "wechat"), auth()), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Map body = response.getBody();
        assertThat(body.get("status")).isEqualTo("created");
        assertThat(body.get("credits")).isEqualTo(10);
        assertThat((Map) body.get("pay_params")).containsKey("out_trade_no");
    }

    @Test
    void rejectsUnknownProduct() {
        ResponseEntity<Map> response = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "nope", "channel", "wechat"), auth()), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=BillingOrderIT test`
Expected: 失败——端点 404 / 类型不存在。

- [ ] **Step 3: 写 VO、服务、控制器**

`ProductVO.java`：

```java
package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ProductVO {

    @JsonProperty("product_id")
    private String productId;

    @JsonProperty("title")
    private String title;

    @JsonProperty("credits")
    private Integer credits;

    @JsonProperty("amount_fen")
    private Integer amountFen;
}
```

`OrderVO.java`：

```java
package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.Map;

@Data
@Builder
public class OrderVO {

    @JsonProperty("order_id")
    private String orderId;

    @JsonProperty("product_id")
    private String productId;

    @JsonProperty("channel")
    private String channel;

    @JsonProperty("amount_fen")
    private Integer amountFen;

    @JsonProperty("credits")
    private Integer credits;

    @JsonProperty("status")
    private String status;

    @JsonProperty("pay_params")
    private Map<String, Object> payParams;
}
```

`CreateOrderRequest.java`：

```java
package com.chuangjian.api.billing.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateOrderRequest {

    @NotBlank
    private String productId;

    @NotBlank
    private String channel;
}
```

`BillingService.java`（本任务实现 `listProducts`/`createOrder`；回调/流水在 Task 5 增补）：

```java
package com.chuangjian.api.billing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.billing.dto.OrderVO;
import com.chuangjian.api.billing.dto.ProductVO;
import com.chuangjian.api.billing.entity.Product;
import com.chuangjian.api.billing.entity.PurchaseOrder;
import com.chuangjian.api.billing.mapper.ProductMapper;
import com.chuangjian.api.billing.mapper.PurchaseOrderMapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import com.chuangjian.api.infra.PaymentClient;
import com.chuangjian.api.infra.PaymentDtos;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Slf4j
@Service
public class BillingService {

    private final ProductMapper productMapper;
    private final PurchaseOrderMapper purchaseOrderMapper;
    private final PaymentClient paymentClient;

    public BillingService(ProductMapper productMapper, PurchaseOrderMapper purchaseOrderMapper, PaymentClient paymentClient) {
        this.productMapper = productMapper;
        this.purchaseOrderMapper = purchaseOrderMapper;
        this.paymentClient = paymentClient;
    }

    /**
     * 列出在售商品。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>查 active=true 商品</li>
     *   <li>按 sort 升序排列</li>
     *   <li>转为对外 VO</li>
     * </ol>
     *
     * @return 商品列表
     */
    public List<ProductVO> listProducts() {
        return productMapper.selectList(new LambdaQueryWrapper<Product>()
                        .eq(Product::getActive, true)
                        .orderByAsc(Product::getSort)).stream()
                .map(product -> ProductVO.builder()
                        .productId(product.getProductId())
                        .title(product.getTitle())
                        .credits(product.getCredits())
                        .amountFen(product.getAmountFen())
                        .build())
                .toList();
    }

    /**
     * 创建订单并预下单。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验商品存在且在售,否则 404</li>
     *   <li>落库订单（created,生成 out_trade_no）</li>
     *   <li>调支付预下单,返回订单 + 支付参数</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param productId 商品 ID
     * @param channel 渠道
     * @return 订单视图
     */
    @Transactional(rollbackFor = Exception.class)
    public OrderVO createOrder(AuthContext authContext, String productId, String channel) {
        Product product = productMapper.selectById(productId);
        if (product == null || !Boolean.TRUE.equals(product.getActive())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "商品不存在或已下架");
        }
        PurchaseOrder order = new PurchaseOrder();
        order.setOrderId(IdGenerator.next("ord_"));
        order.setOwnerType(authContext.subjectType());
        order.setOwnerId(authContext.subjectId());
        order.setProductId(productId);
        order.setChannel(channel);
        order.setAmountFen(product.getAmountFen());
        order.setCredits(product.getCredits());
        order.setStatus("created");
        order.setOutTradeNo(IdGenerator.next("wx_"));
        order.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        purchaseOrderMapper.insert(order);

        PaymentDtos.PayParams payParams = paymentClient.prepay(channel, order.getOrderId(), order.getOutTradeNo(), order.getAmountFen());
        return OrderVO.builder()
                .orderId(order.getOrderId())
                .productId(productId)
                .channel(channel)
                .amountFen(order.getAmountFen())
                .credits(order.getCredits())
                .status(order.getStatus())
                .payParams(payParams.params())
                .build();
    }
}
```

`BillingController.java`（本任务实现 products/orders；回调/流水在 Task 5 增补）：

```java
package com.chuangjian.api.billing.controller;

import com.chuangjian.api.billing.dto.CreateOrderRequest;
import com.chuangjian.api.billing.dto.OrderVO;
import com.chuangjian.api.billing.dto.ProductVO;
import com.chuangjian.api.billing.service.BillingService;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.CurrentSubject;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class BillingController {

    private final BillingService billingService;

    public BillingController(BillingService billingService) {
        this.billingService = billingService;
    }

    /**
     * 返回在售次数包商品。
     *
     * @return 商品列表
     */
    @GetMapping("/products")
    public List<ProductVO> products() {
        return billingService.listProducts();
    }

    /**
     * 创建订单并返回支付参数。
     *
     * @param request HTTP 请求
     * @param body 下单请求
     * @return 订单视图
     */
    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderVO createOrder(HttpServletRequest request, @Valid @RequestBody CreateOrderRequest body) {
        AuthContext authContext = CurrentSubject.require(request);
        return billingService.createOrder(authContext, body.getProductId(), body.getChannel());
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=BillingOrderIT test`
Expected: 3 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/billing/dto/ProductVO.java \
        services/api/src/main/java/com/chuangjian/api/billing/dto/OrderVO.java \
        services/api/src/main/java/com/chuangjian/api/billing/dto/CreateOrderRequest.java \
        services/api/src/main/java/com/chuangjian/api/billing/service/BillingService.java \
        services/api/src/main/java/com/chuangjian/api/billing/controller/BillingController.java \
        services/api/src/test/java/com/chuangjian/api/billing/BillingOrderIT.java
git commit -m "feat(billing): products listing and order creation"
```

---

### Task 5: 支付回调入账（幂等）+ 钱包流水

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/quota/service/QuotaService.java`（加 `topUp`）
- Create: `services/api/src/main/java/com/chuangjian/api/billing/dto/WalletTxnVO.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/billing/service/BillingService.java`（加 `handleCallback`/`listWalletTransactions`）
- Modify: `services/api/src/main/java/com/chuangjian/api/billing/controller/BillingController.java`（加回调/流水端点）
- Test: `services/api/src/test/java/com/chuangjian/api/billing/PaymentCallbackIT.java`

- [ ] **Step 1: 写失败测试（回调幂等 + 入账 + 流水）**

```java
package com.chuangjian.api.billing;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PaymentCallbackIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders auth() {
        Map body = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth((String) body.get("access_token"));
        return headers;
    }

    @Test
    void callbackIsIdempotentAndCreditsOnce() {
        HttpHeaders headers = auth();
        Map order = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "p10", "channel", "wechat"), headers), Map.class).getBody();
        String outTradeNo = (String) ((Map) order.get("pay_params")).get("out_trade_no");

        HttpHeaders callbackHeaders = new HttpHeaders();
        callbackHeaders.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> callback = new HttpEntity<>(
                "{\"out_trade_no\":\"" + outTradeNo + "\",\"success\":true}", callbackHeaders);

        // 回调到达两次
        http.postForEntity("/payments/callback/wechat", callback, String.class);
        http.postForEntity("/payments/callback/wechat", callback, String.class);

        // 付费余额只 +10 一次
        Map quota = http.exchange("/quota", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        assertThat(quota.get("paid_balance")).isEqualTo(10);

        // 流水含一条 purchase
        List txns = http.exchange("/wallet/transactions", HttpMethod.GET, new HttpEntity<>(headers), List.class).getBody();
        long purchases = txns.stream().filter(t -> "purchase".equals(((Map) t).get("type"))).count();
        assertThat(purchases).isEqualTo(1);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=PaymentCallbackIT test`
Expected: 失败——回调端点 404 / `topUp` 不存在。

- [ ] **Step 3: 写 topUp、回调、流水**

`QuotaService.java` 增加（在 `release` 后）：

```java
    /**
     * 支付成功充值付费余额。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>加载或初始化配额账户</li>
     *   <li>付费余额累加 credits</li>
     *   <li>写入 purchase 充值流水</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param credits 充值次数
     * @param orderId 订单引用
     */
    @Transactional(rollbackFor = Exception.class)
    public void topUp(String ownerType, String ownerId, int credits, String orderId) {
        QuotaAccount quotaAccount = ensureAccount(ownerType, ownerId);
        quotaAccount.setPaidBalance(quotaAccount.getPaidBalance() + credits);
        quotaAccountMapper.updateByOwner(quotaAccount);
        saveWalletTxn(ownerType, ownerId, "purchase", credits, orderId);
    }
```

`WalletTxnVO.java`：

```java
package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@Builder
public class WalletTxnVO {

    @JsonProperty("txn_id")
    private String txnId;

    @JsonProperty("type")
    private String type;

    @JsonProperty("amount")
    private Integer amount;

    @JsonProperty("ref_assessment")
    private String refAssessment;

    @JsonProperty("created_at")
    private OffsetDateTime createdAt;
}
```

`BillingService.java` 增加依赖与方法（注入 `QuotaService`、`WalletTxnMapper`；构造器追加）：

```java
    // 字段追加
    private final com.chuangjian.api.quota.service.QuotaService quotaService;
    private final com.chuangjian.api.quota.mapper.WalletTxnMapper walletTxnMapper;
    private final com.chuangjian.api.infra.PaymentClient paymentClientRef = null; // 见构造器实际注入

    /**
     * 处理支付渠道回调并幂等入账。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>验签解析交易号与结果</li>
     *   <li>按 out_trade_no 定位订单,已支付则 no-op（幂等）</li>
     *   <li>created→paid 并充值付费余额</li>
     * </ol>
     *
     * @param channel 渠道
     * @param rawBody 回调报文
     */
    @Transactional(rollbackFor = Exception.class)
    public void handleCallback(String channel, String rawBody) {
        com.chuangjian.api.infra.PaymentDtos.PaymentVerifyResult verify = paymentClient.verify(channel, rawBody);
        if (!verify.success()) {
            log.warn("支付回调验签失败或未成功, channel={}", channel);
            return;
        }
        com.chuangjian.api.billing.entity.PurchaseOrder order = purchaseOrderMapper.selectOne(
                new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<com.chuangjian.api.billing.entity.PurchaseOrder>()
                        .eq(com.chuangjian.api.billing.entity.PurchaseOrder::getOutTradeNo, verify.outTradeNo()));
        if (order == null) {
            throw new com.chuangjian.api.common.BusinessException(com.chuangjian.api.common.ErrorCode.NOT_FOUND, "订单不存在");
        }
        if ("paid".equals(order.getStatus())) {
            return; // 幂等:已入账,不重复
        }
        order.setStatus("paid");
        order.setPaidAt(java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC));
        purchaseOrderMapper.updateById(order);
        quotaService.topUp(order.getOwnerType(), order.getOwnerId(), order.getCredits(), order.getOrderId());
    }

    /**
     * 列出当前主体余额流水（倒序）。
     *
     * @param authContext 当前主体
     * @return 流水列表
     */
    public java.util.List<com.chuangjian.api.billing.dto.WalletTxnVO> listWalletTransactions(com.chuangjian.api.common.AuthContext authContext) {
        return walletTxnMapper.selectList(
                        new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<com.chuangjian.api.quota.entity.WalletTxn>()
                                .eq(com.chuangjian.api.quota.entity.WalletTxn::getOwnerType, authContext.subjectType())
                                .eq(com.chuangjian.api.quota.entity.WalletTxn::getOwnerId, authContext.subjectId())
                                .orderByDesc(com.chuangjian.api.quota.entity.WalletTxn::getCreatedAt)).stream()
                .map(txn -> com.chuangjian.api.billing.dto.WalletTxnVO.builder()
                        .txnId(txn.getTxnId())
                        .type(txn.getType())
                        .amount(txn.getAmount())
                        .refAssessment(txn.getRefAssessment())
                        .createdAt(txn.getCreatedAt())
                        .build())
                .toList();
    }
```

> 注：上面字段块为示意,**实际实现**请把 `quotaService`/`walletTxnMapper` 加入 `BillingService` 现有构造器参数并赋值（删除 `paymentClientRef` 占位行）。最终构造器签名：
> `BillingService(ProductMapper, PurchaseOrderMapper, PaymentClient, QuotaService, WalletTxnMapper)`。

`BillingController.java` 增加端点：

```java
    /**
     * 接收支付渠道异步回调（免鉴权,按签名校验）。
     *
     * @param channel 渠道
     * @param rawBody 回调报文
     */
    @org.springframework.web.bind.annotation.PostMapping("/payments/callback/{channel}")
    public String paymentCallback(@org.springframework.web.bind.annotation.PathVariable String channel,
                                  @org.springframework.web.bind.annotation.RequestBody String rawBody) {
        billingService.handleCallback(channel, rawBody);
        return "ok";
    }

    /**
     * 返回当前主体余额流水。
     *
     * @param request HTTP 请求
     * @return 流水列表
     */
    @GetMapping("/wallet/transactions")
    public java.util.List<com.chuangjian.api.billing.dto.WalletTxnVO> walletTransactions(HttpServletRequest request) {
        AuthContext authContext = CurrentSubject.require(request);
        return billingService.listWalletTransactions(authContext);
    }
```

> 回调端点免鉴权:确认 `AuthInterceptor` 放行 `/payments/callback/**`（与 `/auth/anonymous`、`/auth/login` 同列白名单）。若拦截器用路径白名单,补加该前缀。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=PaymentCallbackIT test`
Expected: 1 test PASS（两次回调,余额 +10 一次,purchase 流水 1 条）。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/quota/service/QuotaService.java \
        services/api/src/main/java/com/chuangjian/api/billing/dto/WalletTxnVO.java \
        services/api/src/main/java/com/chuangjian/api/billing/service/BillingService.java \
        services/api/src/main/java/com/chuangjian/api/billing/controller/BillingController.java \
        services/api/src/main/java/com/chuangjian/api/common/AuthInterceptor.java \
        services/api/src/test/java/com/chuangjian/api/billing/PaymentCallbackIT.java
git commit -m "feat(billing): idempotent payment callback top-up and wallet list"
```

---

## Phase C — 防刷限流接入

### Task 6: SMS 与匿名签发限流

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/auth/service/AuthService.java`（`sendSmsCode`、`anonymous` 加限流）
- Modify: `services/api/src/main/java/com/chuangjian/api/auth/controller/AuthController.java`（传 phone/ip）
- Test: `services/api/src/test/java/com/chuangjian/api/auth/AuthRateLimitIT.java`

- [ ] **Step 1: 写失败测试（超 SMS 限流 → 429 SMS_RATE_LIMITED）**

```java
package com.chuangjian.api.auth;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {"ratelimit.sms-per-hour=2"})
class AuthRateLimitIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void smsCodeRateLimited() {
        String phone = "13800000001";
        Map body = Map.of("phone", phone);
        assertThat(http.postForEntity("/auth/sms-code", body, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(http.postForEntity("/auth/sms-code", body, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        ResponseEntity<Map> third = http.postForEntity("/auth/sms-code", body, Map.class);
        assertThat(third.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(third.getBody().get("code")).isEqualTo("SMS_RATE_LIMITED");
    }
}
```

> `@TestPropertySource` 让本类用独立缓存上下文 + 低阈值,既有 IT 仍用宽松默认不受影响。错误响应体的 `code` 字段由现有 `GlobalExceptionHandler` 输出（沿用既有结构）。

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=AuthRateLimitIT test`
Expected: 失败——sms-code 无限流,第三次仍 204。

- [ ] **Step 3: 写限流接入**

`AuthService.java`：注入 `RateLimiter` 与 `RateLimitProperties`（构造器追加），新增/改造方法：

```java
    /**
     * 发送短信验证码（带防刷限流）。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按手机号与 IP 双键限流</li>
     *   <li>超阈值抛 SMS_RATE_LIMITED</li>
     *   <li>放行则触发验证码下发（MVP 占位）</li>
     * </ol>
     *
     * @param phone 手机号
     * @param ip 客户端 IP
     */
    public void sendSmsCode(String phone, String ip) {
        int limit = rateLimitProperties.getSmsPerHour();
        if (!rateLimiter.tryAcquire("sms:phone:" + phone, limit, 3600)
                || !rateLimiter.tryAcquire("sms:ip:" + ip, limit, 3600)) {
            throw new BusinessException(ErrorCode.SMS_RATE_LIMITED);
        }
        // MVP:占位,不真实下发短信
    }
```

`anonymous()` 改造为 `anonymous(String ip)`，在原逻辑前加：

```java
        if (!rateLimiter.tryAcquire("anon:ip:" + ip, rateLimitProperties.getAnonPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.RATE_LIMITED);
        }
```

`AuthController.java`：`anonymous` 与 `smsCode` 传入 IP/phone：

```java
    @PostMapping("/auth/anonymous")
    public TokenPairVO anonymous(HttpServletRequest request) {
        return authService.anonymous(request.getRemoteAddr());
    }

    @PostMapping("/auth/sms-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void smsCode(@RequestBody Map<String, String> requestBody, HttpServletRequest request) {
        authService.sendSmsCode(requestBody.get("phone"), request.getRemoteAddr());
    }
```

（`AuthController` 顶部 import `jakarta.servlet.http.HttpServletRequest`。）

> 注:`anonymous()` 签名变更,既有调用 `authService.anonymous()` 全部改为带 IP；测试中匿名调用走 HTTP 端点不受影响。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=AuthRateLimitIT test`
Expected: 1 test PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/auth/service/AuthService.java \
        services/api/src/main/java/com/chuangjian/api/auth/controller/AuthController.java \
        services/api/src/test/java/com/chuangjian/api/auth/AuthRateLimitIT.java
git commit -m "feat(billing): SMS and anonymous rate limiting"
```

---

### Task 7: 评测并发/频率 + 上传限流

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`（submit 并发+频率、registerImage 上传限流）
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/mapper/AssessmentMapper.java`（按 owner+state 计数）
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/SubmitRateLimitIT.java`

- [ ] **Step 1: 写失败测试（同主体第二个进行中任务 → 429 CONCURRENT_LIMIT_EXCEEDED）**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {"ratelimit.submit-concurrent-max=1"})
class SubmitRateLimitIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders headers;

    private String createSubmittable() {
        Map created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers), Map.class).getBody();
        String id = (String) created.get("assessment_id");
        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", id + "/" + slot + ".jpg", "slot", slot), headers), Map.class);
        }
        return id;
    }

    @Test
    void secondConcurrentSubmitRejected() {
        Map anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth((String) anon.get("access_token"));

        String first = createSubmittable();
        http.exchange("/assessments/" + first + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        String second = createSubmittable();
        ResponseEntity<Map> response = http.exchange("/assessments/" + second + "/submit",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(response.getBody().get("code")).isEqualTo("CONCURRENT_LIMIT_EXCEEDED");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=SubmitRateLimitIT test`
Expected: 失败——第二次 submit 仍 200。

- [ ] **Step 3: 写限流接入**

`AssessmentMapper.java` 增加按 owner+状态计数（用 `@Select` 或 BaseMapper + Wrapper；此处加默认方法走 Wrapper）。直接在 `AssessmentService` 用 `LambdaQueryWrapper` 计数即可，无需改 Mapper：

`AssessmentService.java`：注入 `RateLimiter` 与 `RateLimitProperties`（构造器追加），在 `submit` 的 `validateMinimalEvidence` 之后、`reserve` 之前插入：

```java
        // 并发评测限制:同主体进行中任务数
        long active = assessmentMapper.selectCount(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<Assessment>()
                .eq(Assessment::getOwnerType, authContext.subjectType())
                .eq(Assessment::getOwnerId, authContext.subjectId())
                .in(Assessment::getState, ACTIVE_STAGES)
                .ne(Assessment::getAssessmentId, assessmentId));
        if (active >= rateLimitProperties.getSubmitConcurrentMax()) {
            throw new BusinessException(ErrorCode.CONCURRENT_LIMIT_EXCEEDED);
        }
        // 发起频率限制
        if (!rateLimiter.tryAcquire("submit:owner:" + authContext.subjectId(),
                rateLimitProperties.getSubmitPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.RATE_LIMITED);
        }
```

`registerImage` 在插入前加上传限流（频率 + 单评测图数）：

```java
        if (!rateLimiter.tryAcquire("upload:owner:" + authContext.subjectId(),
                rateLimitProperties.getUploadPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.UPLOAD_LIMIT_EXCEEDED);
        }
        if (assessmentImageMapper.selectByAssessmentId(assessmentId).size() >= rateLimitProperties.getMaxImagesPerAssessment()) {
            throw new BusinessException(ErrorCode.UPLOAD_LIMIT_EXCEEDED);
        }
```

> `ACTIVE_STAGES` 已是 `AssessmentService` 常量（`QUEUED/QUALITY_GATE/MEASURING/AGGREGATING`）。`registerImage` 已有 `authContext` 参数,直接复用。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=SubmitRateLimitIT test`
Expected: 1 test PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java \
        services/api/src/test/java/com/chuangjian/api/assessment/SubmitRateLimitIT.java
git commit -m "feat(billing): assessment concurrency/rate and upload limits"
```

---

### Task 8: 配置默认值 + 文档 + 全量回归

**Files:**
- Modify: `services/api/README.md`（计费与限流边界）
- Test:（无新增，跑全量回归）

- [ ] **Step 1: 更新 README**

`services/api/README.md` 的「当前实现边界」节追加：

```markdown
## 计费支付 + 防刷限流（计划 6）

- 商业化闭环：`GET /products`、`POST /orders`（返回 pay_params）、`POST /payments/callback/{channel}`（幂等入账）、`GET /wallet/transactions`。
- 支付接缝：`PaymentClient` + `MockPaymentClient`（确定性,全渠道）；真实 WxPay v3 / Apple IAP 验签与预下单留二期。
- 入账幂等：回调以 `purchase_order.status` 把关,`created→paid` 仅一次,`out_trade_no` 唯一索引兜底,余额只加一次。
- 防刷限流：`RateLimiter` + `RedisRateLimiter`（固定窗口）；四类细分 429——`SMS_RATE_LIMITED`/`RATE_LIMITED`/`CONCURRENT_LIMIT_EXCEEDED`/`UPLOAD_LIMIT_EXCEEDED`。
- 阈值配置 `ratelimit.*`（保守初值）：SMS 5/h、匿名 10/h、发起 10/h、并发 1、上传 60/h、单评测图 12。
- 测试边界：`MockPaymentClient` + `InMemoryRateLimiter`；专项限流 IT 用 `@TestPropertySource` 覆盖低阈值（独立上下文）,既有 IT 走宽松测试默认不受影响。
```

- [ ] **Step 2: 跑全量回归**

Run: `mvn test`
Expected: 全部通过（既有 IT 因测试默认宽松阈值不被限流误伤；新增计费/限流 IT 通过）。

- [ ] **Step 3: 提交**

```bash
git add services/api/README.md
git commit -m "docs(billing): billing and rate-limiting boundaries"
```

---

## Self-Review

**1. Spec coverage（逐节对照 PRD §9）**

| PRD | 落点 |
|---|---|
| 9.1 配额模型(免费→付费、扣减顺序) | 计划 3 已实现;本轨 `topUp` 补付费余额入账 |
| 9.2 预占/确认/释放、失败不扣 | 计划 4 已实现,本轨不动 |
| 9.3 F9.1 商品列表 | Task 4 `GET /products` |
| 9.3 F9.2 下单 + 支付参数 | Task 4 `POST /orders` |
| 9.3 F9.3 回调发货(幂等) | Task 5 `POST /payments/callback`（幂等入账） |
| 9.3 F9.4 余额/流水 | `GET /quota`(已有) + Task 5 `GET /wallet/transactions` |
| 9.3 多渠道统一抽象、回调幂等 | `PaymentClient` 渠道参数 + status 把关 |
| 9.4 SMS 防刷 | Task 6 `SMS_RATE_LIMITED` |
| 9.4 设备态滥用(匿名刷量) | Task 6 匿名签发 IP 限流 |
| 9.4 评测发起限流(并发/频率) | Task 7 `CONCURRENT_LIMIT_EXCEEDED` + `RATE_LIMITED` |
| 9.4 上传滥用 | Task 7 `UPLOAD_LIMIT_EXCEEDED`(频率 + 单评测图数) |
| 9.6 验收:幂等余额只加一次 | Task 5 IT `callbackIsIdempotentAndCreditsOnce` |
| 9.7 限流四码细分 | Task 3 `ErrorCode` +4;Task 6/7 触发 |
| 11.2 错误码 | `IDEMPOTENT_CONFLICT`/`CONCURRENT_LIMIT_EXCEEDED`/`UPLOAD_LIMIT_EXCEEDED`/`SMS_RATE_LIMITED` |

留二期（非缺口，PRD 标注）：F9.5 退款、真实 WxPay/IAP 验签、设备指纹、风控打标、盗图比对。设备指纹用「月配额 N=3 + 匿名签发限流」MVP 兜底。

**2. Placeholder scan:** 无 TODO/TBD。Task 5 `BillingService` 字段块标注为「示意」并给出最终构造器签名——执行者按签名落地（这是接线说明，非占位代码）。限流阈值为具体可配初值。

**3. Type consistency:** `PaymentClient.prepay/verify`、`PaymentDtos.PayParams/PaymentVerifyResult`、`RateLimiter.tryAcquire`、`Product/PurchaseOrder` 字段、`ProductVO/OrderVO/WalletTxnVO`、`QuotaService.topUp`、`ErrorCode` 4 码跨任务一致。`BillingService` 构造器最终为 `(ProductMapper, PurchaseOrderMapper, PaymentClient, QuotaService, WalletTxnMapper)`，Task 4 建 3 参版、Task 5 扩到 5 参——执行 Task 5 时同步改构造器（已在注中明示）。回调端点免鉴权依赖 `AuthInterceptor` 白名单补 `/payments/callback/**`（Task 5 注明）。

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-13-billing-rate-limiting-track.md`. Two execution options:

**1. Subagent-Driven (recommended)** - 每个 Task 派新 subagent,任务间双段 review。

**2. Inline Execution** - 本会话内用 executing-plans 批量执行,带检查点。

**前置条件:** 本地需 JDK 17;本轨基于计划 3 配额骨架,可与计划 4（评测引擎）独立并行执行。

Which approach?

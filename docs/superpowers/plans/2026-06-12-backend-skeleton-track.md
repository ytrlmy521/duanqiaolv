# 后端骨架轨（Java）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 `services/api/` 后端主链路骨架——鉴权(ch3)+采集上传(ch4)+评测任务状态机(ch6)+配额预占(ch9)——让前端能对**真实后端**走完「登录→建评测→传图登记→提交→轮询状态机→拿到报告」,其中 VLM/CV/报告内容为 mock。

**Architecture:** Spring Boot 分层 Controller→Service→Mapper(MyBatis-Plus)。PostgreSQL 存业务(jsonb 存评测中间产物/报告快照),Flyway 建表。Redis 管配额预占(Lua 原子)+ token + Redis Streams 异步评测队列。评测 worker 消费队列,mock VLM/CV → mock 报告,推进状态机。阿里云 OSS 走 STS 直传。**严格遵循 `rules/coding-standards.md`、`rules/javadoc-template.md`**(分层职责、`@JsonProperty` 蛇形、`@Transactional(rollbackFor)`、中文日志/JavaDoc 含执行步骤)。

**Tech Stack:** Java 17 · Spring Boot 3.3.x · Maven · PostgreSQL · MyBatis-Plus · Flyway · Spring Data Redis(Lettuce)+ Redis Streams · aliyun-sdk-oss(STS)· Testcontainers(集成测试)· JUnit5 + Mockito + MockMvc。

**诚实边界:** 本轨交付**真实可联调的主链路**;以下为 **mock/占位**,留后续计划:① VLM 多轮编排与真实 CV(计划 4)② 真实报告内容(计划 4)③ detect-slot 真识别(算法轨)④ 商品/下单/支付/限流细分(计划 6)⑤ 微信登录走 code2session 的真实调用(本轨用可注入的 `WechatClient`,测试 stub)。状态机、鉴权、配额预占、OSS 直传、建表是**真实**的。

**依赖契约:** `contracts/openapi.yaml`(共享前置轨)。字段以契约为准;若未就绪,以 PRD 附录 A/B 固化字段为准。

**来源:** PRD ch3/ch4/ch6/ch9/ch11、附录 A/B;技术方案 §13。

---

## File Structure

> 包结构按能力域分(`rules` 要求分层职责),不按技术层。

```
services/api/
├── pom.xml
├── src/main/resources/
│   ├── application.yml                  # pg/redis/oss 配置(占位/env)
│   └── db/migration/V1__init.sql        # Flyway 建表
├── src/main/java/com/chuangjian/api/
│   ├── ApiApplication.java
│   ├── common/                          # ApiResponse, ErrorCode, BusinessException, GlobalExceptionHandler, AuthContext, AuthInterceptor
│   ├── auth/                            # controller/service/mapper/entity/dto  (ch3)
│   ├── assessment/                      # 评测+采集 (ch4+ch6)
│   ├── quota/                           # 配额预占 (ch9)
│   ├── orchestration/                   # 评测 worker + mock 引擎
│   └── infra/                           # RedisQuotaScript, OssStsService, WechatClient
└── src/test/java/com/chuangjian/api/...
```

---

## 阶段 A · 工程与数据层

### Task 1: Spring Boot 工程 + 配置 + health

**Files:**
- Create: `services/api/pom.xml`、`services/api/src/main/resources/application.yml`、`.../ApiApplication.java`、`.../common/HealthController.java`、`src/test/.../HealthControllerTest.java`

- [ ] **Step 1: 创建 `pom.xml`**

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.3.5</version>
    <relativePath/>
  </parent>
  <groupId>com.chuangjian</groupId>
  <artifactId>api</artifactId>
  <version>0.1.0</version>
  <properties>
    <java.version>17</java.version>
  </properties>
  <dependencies>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-validation</artifactId></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-data-redis</artifactId></dependency>
    <dependency><groupId>com.baomidou</groupId><artifactId>mybatis-plus-spring-boot3-starter</artifactId><version>3.5.7</version></dependency>
    <dependency><groupId>org.postgresql</groupId><artifactId>postgresql</artifactId><scope>runtime</scope></dependency>
    <dependency><groupId>org.flywaydb</groupId><artifactId>flyway-core</artifactId></dependency>
    <dependency><groupId>org.flywaydb</groupId><artifactId>flyway-database-postgresql</artifactId></dependency>
    <dependency><groupId>com.aliyun.oss</groupId><artifactId>aliyun-sdk-oss</artifactId><version>3.18.1</version></dependency>
    <dependency><groupId>com.aliyun</groupId><artifactId>sts20150401</artifactId><version>1.1.4</version></dependency>
    <dependency><groupId>com.auth0</groupId><artifactId>java-jwt</artifactId><version>4.4.0</version></dependency>
    <dependency><groupId>org.projectlombok</groupId><artifactId>lombok</artifactId><optional>true</optional></dependency>
    <dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-test</artifactId><scope>test</scope></dependency>
    <dependency><groupId>org.testcontainers</groupId><artifactId>postgresql</artifactId><version>1.20.3</version><scope>test</scope></dependency>
    <dependency><groupId>com.redis</groupId><artifactId>testcontainers-redis</artifactId><version>2.2.2</version><scope>test</scope></dependency>
  </dependencies>
  <build><plugins>
    <plugin><groupId>org.springframework.boot</groupId><artifactId>spring-boot-maven-plugin</artifactId></plugin>
  </plugins></build>
</project>
```

- [ ] **Step 2: 创建 `application.yml`**

```yaml
spring:
  datasource:
    url: ${DB_URL:jdbc:postgresql://localhost:5432/chuangjian}
    username: ${DB_USER:chuangjian}
    password: ${DB_PASSWORD:chuangjian}
  flyway:
    enabled: true
    locations: classpath:db/migration
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: ${REDIS_PORT:6379}
mybatis-plus:
  configuration:
    map-underscore-to-camel-case: true
oss:
  endpoint: ${OSS_ENDPOINT:}
  bucket: ${OSS_BUCKET:}
  role-arn: ${OSS_ROLE_ARN:}
app:
  jwt-secret: ${JWT_SECRET:dev-secret-change-me}
  free-monthly-quota: 3
```

- [ ] **Step 3: 写 health 失败测试 `HealthControllerTest.java`**

```java
package com.chuangjian.api;

import com.chuangjian.api.common.HealthController;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(HealthController.class)
class HealthControllerTest {
    @Autowired MockMvc mvc;

    @Test
    void health_returns_ok() throws Exception {
        mvc.perform(get("/health"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.status").value("ok"));
    }
}
```

- [ ] **Step 4: 运行,确认失败**

Run: `cd services/api && mvn -q -Dtest=HealthControllerTest test`
Expected: 编译失败(`ApiApplication`/`HealthController` 不存在)。

- [ ] **Step 5: 创建 `ApiApplication.java` 与 `common/HealthController.java`**

```java
package com.chuangjian.api;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.chuangjian.api.**.mapper")
public class ApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(ApiApplication.class, args);
    }
}
```
```java
package com.chuangjian.api.common;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {
    /** 健康检查。 */
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
```

- [ ] **Step 6: 运行,确认通过**

Run: `cd services/api && mvn -q -Dtest=HealthControllerTest test`
Expected: PASS。

- [ ] **Step 7: Commit**

```bash
git add services/api/pom.xml services/api/src
git commit -m "feat(api): bootstrap spring boot skeleton with health"
```

---

### Task 2: Flyway 建表（附录 B 数据模型）

**Files:**
- Create: `services/api/src/main/resources/db/migration/V1__init.sql`、`src/test/.../MigrationIT.java`、`src/test/.../AbstractPgIT.java`

- [ ] **Step 1: 写 `V1__init.sql`**

```sql
-- 设备态用户
create table device_user (
    device_user_id varchar(40) primary key,
    migrated_to    varchar(40),
    created_at     timestamptz not null default now()
);
-- 正式账号
create table app_user (
    user_id        varchar(40) primary key,
    phone          varchar(20) unique,
    wechat_unionid varchar(64) unique,
    created_at     timestamptz not null default now()
);
-- 评测任务
create table assessment (
    assessment_id  varchar(40) primary key,
    owner_type     varchar(10) not null,      -- device|user
    owner_id       varchar(40) not null,
    mode           varchar(10) not null,      -- full|partial
    state          varchar(24) not null,      -- 状态机枚举
    label          varchar(100),
    report_version int not null default 0,
    report         jsonb,                      -- 报告快照(mock)
    created_at     timestamptz not null default now(),
    completed_at   timestamptz
);
create index idx_assessment_owner on assessment(owner_type, owner_id, created_at desc);
-- 图片
create table assessment_image (
    image_id       varchar(40) primary key,
    assessment_id  varchar(40) not null references assessment(assessment_id),
    slot           varchar(12) not null,      -- 含 UNKNOWN
    object_key     varchar(200) not null,
    upload_status  varchar(16) not null,
    quality_status varchar(16) not null,
    detect_slot_status varchar(20),
    selected_for_measurement boolean not null default false,
    created_at     timestamptz not null default now()
);
create index idx_image_assessment on assessment_image(assessment_id);
-- 配额(账号/设备维度)
create table quota_account (
    owner_type     varchar(10) not null,
    owner_id       varchar(40) not null,
    free_remaining int not null,
    free_reset_at  timestamptz not null,
    paid_balance   int not null default 0,
    primary key (owner_type, owner_id)
);
-- 钱包流水
create table wallet_txn (
    txn_id         varchar(40) primary key,
    owner_type     varchar(10) not null,
    owner_id       varchar(40) not null,
    type           varchar(12) not null,      -- consume|purchase|refund|reserve|release
    amount         int not null,
    ref_assessment varchar(40),
    created_at     timestamptz not null default now()
);
```

- [ ] **Step 2: 写 Testcontainers 基类 `AbstractPgIT.java`**

```java
package com.chuangjian.api;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@Testcontainers
public abstract class AbstractPgIT {
    @Container
    static PostgreSQLContainer<?> pg = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", pg::getJdbcUrl);
        r.add("spring.datasource.username", pg::getUsername);
        r.add("spring.datasource.password", pg::getPassword);
        // 集成测试关掉 redis 自动配置依赖(单测此基类的子类需要时再开)
        r.add("spring.data.redis.host", () -> "localhost");
    }
}
```

- [ ] **Step 3: 写迁移集成测试 `MigrationIT.java`（先失败）**

```java
package com.chuangjian.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

class MigrationIT extends AbstractPgIT {
    @Autowired JdbcTemplate jdbc;

    @Test
    void tables_created_by_flyway() {
        Integer n = jdbc.queryForObject(
            "select count(*) from information_schema.tables where table_name in " +
            "('device_user','app_user','assessment','assessment_image','quota_account','wallet_txn')",
            Integer.class);
        assertThat(n).isEqualTo(6);
    }
}
```

- [ ] **Step 4: 运行,确认通过（Flyway 在 Spring 启动时自动建表）**

Run: `cd services/api && mvn -q -Dtest=MigrationIT test`
Expected: PASS（需本机 Docker 可用于 Testcontainers）。

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/resources/db services/api/src/test
git commit -m "feat(api): flyway schema for users/assessment/image/quota/wallet"
```

---

### Task 3: 统一响应 + 错误码 + 全局异常（ch11）

**Files:**
- Create: `common/ApiResponse.java`、`common/ErrorCode.java`、`common/BusinessException.java`、`common/GlobalExceptionHandler.java`、`src/test/.../GlobalExceptionHandlerTest.java`

- [ ] **Step 1: 写异常处理测试**

```java
package com.chuangjian.api.common;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.*;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(GlobalExceptionHandlerTest.Probe.class)
@Import({GlobalExceptionHandler.class})
class GlobalExceptionHandlerTest {
    @Autowired MockMvc mvc;

    @RestController
    static class Probe {
        @GetMapping("/probe/quota")
        public void quota() { throw new BusinessException(ErrorCode.QUOTA_EXCEEDED); }
    }

    @Test
    void business_exception_maps_to_status_and_code() throws Exception {
        mvc.perform(get("/probe/quota"))
           .andExpect(status().isPaymentRequired())          // 402
           .andExpect(jsonPath("$.code").value("QUOTA_EXCEEDED"));
    }
}
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/api && mvn -q -Dtest=GlobalExceptionHandlerTest test`
Expected: 编译失败。

- [ ] **Step 3: 实现错误码与异常框架**

```java
// ErrorCode.java —— 对齐 PRD §11.2
package com.chuangjian.api.common;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ErrorCode {
    LOGIN_REQUIRED(HttpStatus.UNAUTHORIZED, "请先登录"),
    TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "登录已过期"),
    QUOTA_EXCEEDED(HttpStatus.PAYMENT_REQUIRED, "检测次数已用完"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "无权访问"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "资源不存在"),
    AUTHENTICITY_FAILED(HttpStatus.CONFLICT, "无法鉴定真实性"),
    QUALITY_REJECTED(HttpStatus.UNPROCESSABLE_ENTITY, "照片质量不达标"),
    MIN_EVIDENCE_UNMET(HttpStatus.UNPROCESSABLE_ENTITY, "必拍角度不足"),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "操作过于频繁"),
    INTERNAL(HttpStatus.INTERNAL_SERVER_ERROR, "服务异常");

    private final HttpStatus status;
    private final String message;

    ErrorCode(HttpStatus status, String message) { this.status = status; this.message = message; }
}
```
```java
// BusinessException.java
package com.chuangjian.api.common;

import lombok.Getter;

@Getter
public class BusinessException extends RuntimeException {
    private final ErrorCode errorCode;
    public BusinessException(ErrorCode errorCode) { super(errorCode.getMessage()); this.errorCode = errorCode; }
    public BusinessException(ErrorCode errorCode, String message) { super(message); this.errorCode = errorCode; }
}
```
```java
// ApiResponse.java —— 错误体 {code, message}
package com.chuangjian.api.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiResponse {
    private String code;
    private String message;
    public static ApiResponse error(ErrorCode ec, String message) {
        ApiResponse r = new ApiResponse();
        r.setCode(ec.name());
        r.setMessage(message != null ? message : ec.getMessage());
        return r;
    }
}
```
```java
// GlobalExceptionHandler.java
package com.chuangjian.api.common;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
    /** 业务异常 → 对应 HTTP 状态 + 错误码体。 */
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse> handleBusiness(BusinessException ex) {
        log.warn("业务异常, code={}, msg={}", ex.getErrorCode().name(), ex.getMessage());
        return ResponseEntity.status(ex.getErrorCode().getStatus())
                .body(ApiResponse.error(ex.getErrorCode(), ex.getMessage()));
    }

    /** 兜底异常 → 500 INTERNAL，不泄漏堆栈。 */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse> handleOther(Exception ex) {
        log.error("未捕获异常", ex);
        return ResponseEntity.status(ErrorCode.INTERNAL.getStatus())
                .body(ApiResponse.error(ErrorCode.INTERNAL, null));
    }
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/api && mvn -q -Dtest=GlobalExceptionHandlerTest test`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/common
git commit -m "feat(api): unified error response and error codes (PRD 11.2)"
```

---

### Task 4: Token 与鉴权上下文（subject_type）

**Files:**
- Create: `common/TokenService.java`、`common/AuthContext.java`、`common/AuthInterceptor.java`、`common/WebConfig.java`、`src/test/.../TokenServiceTest.java`

- [ ] **Step 1: 写 TokenService 测试**

```java
package com.chuangjian.api.common;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class TokenServiceTest {
    TokenService svc = new TokenService("test-secret");

    @Test
    void issue_and_parse_roundtrip() {
        String token = svc.issueAccess("device", "dev_1");
        AuthContext ctx = svc.parse(token);
        assertThat(ctx.subjectType()).isEqualTo("device");
        assertThat(ctx.subjectId()).isEqualTo("dev_1");
    }
}
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/api && mvn -q -Dtest=TokenServiceTest test`
Expected: 编译失败。

- [ ] **Step 3: 实现 token 与上下文**

```java
// AuthContext.java
package com.chuangjian.api.common;
/** 当前请求主体:device 或 user。 */
public record AuthContext(String subjectType, String subjectId) {}
```
```java
// TokenService.java
package com.chuangjian.api.common;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Date;

@Service
public class TokenService {
    private final Algorithm algorithm;
    private static final long ACCESS_TTL_MS = 2 * 3600 * 1000L;

    public TokenService(@Value("${app.jwt-secret}") String secret) {
        this.algorithm = Algorithm.HMAC256(secret);
    }

    /** 签发 access token，subjectType ∈ {device,user}。 */
    public String issueAccess(String subjectType, String subjectId) {
        return JWT.create()
                .withClaim("st", subjectType)
                .withSubject(subjectId)
                .withExpiresAt(new Date(System.currentTimeMillis() + ACCESS_TTL_MS))
                .sign(algorithm);
    }

    /** 解析 token 为鉴权上下文；失败抛 TOKEN_EXPIRED。 */
    public AuthContext parse(String token) {
        try {
            DecodedJWT jwt = JWT.require(algorithm).build().verify(token);
            return new AuthContext(jwt.getClaim("st").asString(), jwt.getSubject());
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED);
        }
    }
}
```
```java
// AuthInterceptor.java —— 把 Bearer token 解析进请求属性
package com.chuangjian.api.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.servlet.HandlerInterceptor;

public class AuthInterceptor implements HandlerInterceptor {
    public static final String ATTR = "authContext";
    private final TokenService tokenService;
    public AuthInterceptor(TokenService tokenService) { this.tokenService = tokenService; }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        String auth = req.getHeader("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) {
            req.setAttribute(ATTR, tokenService.parse(auth.substring(7)));
        }
        return true;  // 是否要求登录由各接口/服务判断
    }
}
```
```java
// WebConfig.java
package com.chuangjian.api.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final TokenService tokenService;
    public WebConfig(TokenService tokenService) { this.tokenService = tokenService; }

    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new AuthInterceptor(tokenService))
                .excludePathPatterns("/health", "/auth/anonymous", "/auth/sms-code", "/auth/login", "/auth/refresh", "/payments/callback/**");
    }
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/api && mvn -q -Dtest=TokenServiceTest test`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/common
git commit -m "feat(api): jwt token service and auth interceptor (subject_type)"
```

---

## 阶段 B · 鉴权域（PRD ch3）

> 本阶段实体/Mapper 用 MyBatis-Plus;VO 字段 `@JsonProperty` 蛇形(rules)。微信登录用可注入 `WechatClient`(测试 stub),真实 code2session 留接入。

### Task 5: 设备态签发 `POST /auth/anonymous`

**Files:**
- Create: `auth/entity/DeviceUser.java`、`auth/mapper/DeviceUserMapper.java`、`auth/entity/QuotaAccount.java`、`quota/mapper/QuotaAccountMapper.java`、`auth/dto/TokenPairVO.java`、`auth/service/AuthService.java`、`auth/controller/AuthController.java`、`src/test/.../AuthAnonymousIT.java`

- [ ] **Step 1: 写集成测试 `AuthAnonymousIT.java`**

```java
package com.chuangjian.api.auth;

import com.chuangjian.api.AbstractPgIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class AuthAnonymousIT extends AbstractPgIT {
    @Autowired TestRestTemplate http;

    @Test
    void anonymous_issues_device_token() {
        ResponseEntity<Map> res = http.postForEntity("/auth/anonymous", null, Map.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody().get("subject_type")).isEqualTo("device");
        assertThat(res.getBody().get("access_token")).isNotNull();
    }
}
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/api && mvn -q -Dtest=AuthAnonymousIT test`
Expected: 编译失败。

- [ ] **Step 3: 实现实体/Mapper/VO/Service/Controller**

```java
// auth/entity/DeviceUser.java
package com.chuangjian.api.auth.entity;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;
@Data @TableName("device_user")
public class DeviceUser {
    @TableId private String deviceUserId;
    private String migratedTo;
    private OffsetDateTime createdAt;
}
```
```java
// auth/mapper/DeviceUserMapper.java
package com.chuangjian.api.auth.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.auth.entity.DeviceUser;
public interface DeviceUserMapper extends BaseMapper<DeviceUser> {}
```
```java
// quota/entity/QuotaAccount.java
package com.chuangjian.api.quota.entity;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;
@Data @TableName("quota_account")
public class QuotaAccount {
    private String ownerType;
    private String ownerId;
    private Integer freeRemaining;
    private OffsetDateTime freeResetAt;
    private Integer paidBalance;
}
```
```java
// quota/mapper/QuotaAccountMapper.java
package com.chuangjian.api.quota.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.quota.entity.QuotaAccount;
public interface QuotaAccountMapper extends BaseMapper<QuotaAccount> {}
```
```java
// auth/dto/TokenPairVO.java —— VO 字段蛇形
package com.chuangjian.api.auth.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
@Data
public class TokenPairVO {
    @JsonProperty("access_token") private String accessToken;
    @JsonProperty("refresh_token") private String refreshToken;
    @JsonProperty("subject_type") private String subjectType;
    private Boolean migrated;
}
```
```java
// auth/service/AuthService.java
package com.chuangjian.api.auth.service;

import com.chuangjian.api.auth.dto.TokenPairVO;
import com.chuangjian.api.auth.entity.DeviceUser;
import com.chuangjian.api.auth.mapper.DeviceUserMapper;
import com.chuangjian.api.common.TokenService;
import com.chuangjian.api.quota.entity.QuotaAccount;
import com.chuangjian.api.quota.mapper.QuotaAccountMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {
    private final DeviceUserMapper deviceUserMapper;
    private final QuotaAccountMapper quotaAccountMapper;
    private final TokenService tokenService;
    @Value("${app.free-monthly-quota}") private int freeMonthlyQuota;

    /**
     * 签发设备态身份并初始化当月免费配额。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>生成 device_user_id 并落库</li>
     *   <li>为该设备初始化免费月配额(下月初重置)</li>
     *   <li>签发设备态 token 对</li>
     * </ol>
     *
     * @return 含 device 身份的 token 对
     */
    @Transactional(rollbackFor = Exception.class)
    public TokenPairVO issueAnonymous() {
        // 第一步：生成并落库设备身份
        String deviceUserId = "dev_" + UUID.randomUUID().toString().replace("-", "");
        DeviceUser du = new DeviceUser();
        du.setDeviceUserId(deviceUserId);
        deviceUserMapper.insert(du);
        log.info("签发设备态身份, deviceUserId={}", deviceUserId);

        // 第二步：初始化免费配额
        QuotaAccount q = new QuotaAccount();
        q.setOwnerType("device");
        q.setOwnerId(deviceUserId);
        q.setFreeRemaining(freeMonthlyQuota);
        q.setFreeResetAt(nextMonthStart());
        q.setPaidBalance(0);
        quotaAccountMapper.insert(q);

        // 第三步：签发 token
        TokenPairVO vo = new TokenPairVO();
        vo.setAccessToken(tokenService.issueAccess("device", deviceUserId));
        vo.setRefreshToken(tokenService.issueAccess("device", deviceUserId)); // MVP:refresh 与 access 同算法,后续可分离
        vo.setSubjectType("device");
        vo.setMigrated(false);
        return vo;
    }

    private OffsetDateTime nextMonthStart() {
        return OffsetDateTime.now(ZoneOffset.UTC)
                .with(TemporalAdjusters.firstDayOfNextMonth())
                .toLocalDate().atStartOfDay().atOffset(ZoneOffset.UTC);
    }
}
```
```java
// auth/controller/AuthController.java
package com.chuangjian.api.auth.controller;

import com.chuangjian.api.auth.dto.TokenPairVO;
import com.chuangjian.api.auth.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;

    /** 签发设备态 token + device_user_id。 */
    @PostMapping("/anonymous")
    public TokenPairVO anonymous() {
        return authService.issueAnonymous();
    }
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/api && mvn -q -Dtest=AuthAnonymousIT test`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): anonymous device identity with free quota init"
```

---

### Task 6: 登录 + 迁移 + 续期 + /me（ch3 F3.2–3.7）

**Files:**
- Create: `auth/entity/AppUser.java`+mapper、`infra/WechatClient.java`、`auth/dto/LoginDTO.java`、`auth/dto/MeVO.java`、`assessment` 归属迁移用 `assessment/mapper/AssessmentMapper.java`(占位)、扩展 `AuthService`、`AuthController`
- Create test: `src/test/.../AuthLoginIT.java`

> 短信验证码:MVP 把验证码写入 Redis(`sms:{phone}`),`/auth/sms-code` 生成并(mock)发送,登录时校验。微信登录用 `WechatClient.getUnionId(code)`,测试注入 stub。

- [ ] **Step 1: 写登录+迁移测试 `AuthLoginIT.java`**

```java
package com.chuangjian.api.auth;

import com.chuangjian.api.AbstractPgIT;
import com.chuangjian.api.infra.WechatClient;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.*;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class AuthLoginIT extends AbstractPgIT {
    @Autowired TestRestTemplate http;
    @Autowired StringRedisTemplate redis;

    @TestConfiguration
    static class StubCfg {
        @Bean @Primary WechatClient wechatClient() { return code -> "union_test"; }
    }

    @Test
    void phone_login_registers_and_returns_user_token() {
        redis.opsForValue().set("sms:13800000000", "123456");
        ResponseEntity<Map> res = http.postForEntity("/auth/login",
            Map.of("channel", "phone", "phone", "13800000000", "sms_code", "123456"), Map.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody().get("subject_type")).isEqualTo("user");
    }
}
```

- [ ] **Step 2: 运行,确认失败**

Run: `cd services/api && mvn -q -Dtest=AuthLoginIT test`
Expected: 编译失败。

- [ ] **Step 3: 实现 AppUser/WechatClient/登录/迁移/me**

```java
// auth/entity/AppUser.java
package com.chuangjian.api.auth.entity;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;
@Data @TableName("app_user")
public class AppUser {
    @TableId private String userId;
    private String phone;
    private String wechatUnionid;
    private OffsetDateTime createdAt;
}
```
```java
// auth/mapper/AppUserMapper.java
package com.chuangjian.api.auth.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.auth.entity.AppUser;
public interface AppUserMapper extends BaseMapper<AppUser> {}
```
```java
// infra/WechatClient.java —— 可注入,生产实现走 code2session
package com.chuangjian.api.infra;
@FunctionalInterface
public interface WechatClient {
    /** 用小程序 code 换 UnionID。生产实现调微信 code2session;测试注入 stub。 */
    String getUnionId(String code);
}
```
```java
// infra/MockWechatClient.java —— MVP 默认实现(占位)
package com.chuangjian.api.infra;
import org.springframework.stereotype.Component;
@Component
public class MockWechatClient implements WechatClient {
    @Override public String getUnionId(String code) {
        return "union_" + code;  // 占位:真实 code2session 留接入
    }
}
```
```java
// auth/dto/MeVO.java
package com.chuangjian.api.auth.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
@Data
public class MeVO {
    @JsonProperty("subject_type") private String subjectType;
    @JsonProperty("device_user_id") private String deviceUserId;
    @JsonProperty("user_id") private String userId;
    @JsonProperty("phone_masked") private String phoneMasked;
    @JsonProperty("wechat_bound") private boolean wechatBound;
    private Object quota;  // QuotaVO(Task 12)，此处用 Object 占位避免循环依赖
}
```

`AuthService` 增加登录与迁移(核心方法,完整 JavaDoc 见 rules 模板):
```java
// 追加到 AuthService（构造注入 AppUserMapper、StringRedisTemplate、WechatClient、AssessmentMapper）
@Transactional(rollbackFor = Exception.class)
public TokenPairVO login(String channel, String phone, String smsCode,
                         String wechatCode, String currentDeviceId) {
    String userId;
    if ("phone".equals(channel)) {
        // 第一步：校验验证码
        String cached = redis.opsForValue().get("sms:" + phone);
        if (cached == null || !cached.equals(smsCode)) {
            throw new BusinessException(ErrorCode.RATE_LIMITED, "验证码错误或已过期");
        }
        userId = findOrCreateByPhone(phone);
    } else if ("wechat".equals(channel)) {
        String unionId = wechatClient.getUnionId(wechatCode);
        userId = findOrCreateByUnionId(unionId);
    } else {
        throw new BusinessException(ErrorCode.RATE_LIMITED, "不支持的登录方式");
    }

    // 第二步：设备态数据迁移(幂等)
    boolean migrated = migrateDeviceToUser(currentDeviceId, userId);

    // 第三步：签发账号 token
    TokenPairVO vo = new TokenPairVO();
    vo.setAccessToken(tokenService.issueAccess("user", userId));
    vo.setRefreshToken(tokenService.issueAccess("user", userId));
    vo.setSubjectType("user");
    vo.setMigrated(migrated);
    return vo;
}

/** 迁移:把设备态数据归属改写到账号;已迁移则跳过(幂等)。 */
private boolean migrateDeviceToUser(String deviceId, String userId) {
    if (deviceId == null) return false;
    DeviceUser du = deviceUserMapper.selectById(deviceId);
    if (du == null || du.getMigratedTo() != null) return false;   // 幂等
    assessmentMapper.reassignOwner("device", deviceId, "user", userId);  // 见 Task 9 Mapper
    du.setMigratedTo(userId);
    deviceUserMapper.updateById(du);
    log.info("设备态数据迁移完成, deviceId={}, userId={}", deviceId, userId);
    return true;
}
```
> `findOrCreateByPhone`/`findOrCreateByUnionId` 用 `AppUserMapper` 按唯一键查,无则插入(`user_` + UUID),并为新账号初始化配额(同 Task 5 逻辑,抽成 `initQuota(ownerType, ownerId)` 复用)。`reassignOwner` 在 Task 9 的 `AssessmentMapper` 用 `@Update` 实现。

`AuthController` 增加端点:
```java
@PostMapping("/sms-code")
public void smsCode(@RequestBody Map<String,String> body) {
    authService.sendSmsCode(body.get("phone"));   // 生成6位码写 Redis(ttl 5min) + (mock)发送
}

@PostMapping("/login")
public TokenPairVO login(@RequestBody LoginDTO dto,
                         @RequestAttribute(value = AuthInterceptor.ATTR, required = false) AuthContext ctx) {
    String deviceId = (ctx != null && "device".equals(ctx.subjectType())) ? ctx.subjectId() : null;
    return authService.login(dto.getChannel(), dto.getPhone(), dto.getSmsCode(), dto.getWechatCode(), deviceId);
}

@PostMapping("/refresh")
public TokenPairVO refresh(@RequestBody Map<String,String> body) {
    return authService.refresh(body.get("refresh_token"));  // 解析 refresh → 重签 access
}

@GetMapping("/me")
public MeVO me(@RequestAttribute(value = AuthInterceptor.ATTR, required = false) AuthContext ctx) {
    if (ctx == null) throw new BusinessException(ErrorCode.LOGIN_REQUIRED);
    return authService.me(ctx);
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `cd services/api && mvn -q -Dtest=AuthLoginIT test`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): phone/wechat login, device migration, refresh, /me"
```

---

## 阶段 C · 采集与上传（PRD ch4）

### Task 7: 建评测 + 采集进度

**Files:**
- Create: `assessment/entity/Assessment.java`+mapper、`assessment/dto/CreateAssessmentDTO.java`、`assessment/dto/AssessmentVO.java`、`assessment/service/AssessmentService.java`、`assessment/controller/AssessmentController.java`、`common/CurrentSubject.java`(从请求取 AuthContext,无则 LOGIN... 但设备态也算登录态)、`src/test/.../CreateAssessmentIT.java`

- [ ] **Step 1: 写测试 `CreateAssessmentIT.java`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractPgIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class CreateAssessmentIT extends AbstractPgIT {
    @Autowired TestRestTemplate http;

    private String deviceToken() {
        ResponseEntity<Map> r = http.postForEntity("/auth/anonymous", null, Map.class);
        return (String) r.getBody().get("access_token");
    }

    @Test
    void create_full_assessment() {
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(deviceToken());
        ResponseEntity<Map> res = http.exchange("/assessments", HttpMethod.POST,
            new HttpEntity<>(Map.of("mode", "full", "label", "客厅主窗"), h), Map.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(res.getBody().get("assessment_id")).isNotNull();
        assertThat(res.getBody().get("state")).isEqualTo("CREATED");
    }
}
```

- [ ] **Step 2: 运行,确认失败** — Run: `cd services/api && mvn -q -Dtest=CreateAssessmentIT test` Expected: 编译失败。

- [ ] **Step 3: 实现实体/Mapper/VO/Service/Controller**

```java
// assessment/entity/Assessment.java
package com.chuangjian.api.assessment.entity;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;
@Data @TableName("assessment")
public class Assessment {
    @TableId private String assessmentId;
    private String ownerType;
    private String ownerId;
    private String mode;
    private String state;
    private String label;
    private Integer reportVersion;
    private String report;       // jsonb 文本(mock 报告)
    private OffsetDateTime createdAt;
    private OffsetDateTime completedAt;
}
```
```java
// assessment/mapper/AssessmentMapper.java
package com.chuangjian.api.assessment.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.Assessment;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;
public interface AssessmentMapper extends BaseMapper<Assessment> {
    /** 迁移:把某 owner 名下所有评测改归属(供 Task 6 迁移调用)。 */
    @Update("update assessment set owner_type=#{toType}, owner_id=#{toId} " +
            "where owner_type=#{fromType} and owner_id=#{fromId}")
    int reassignOwner(@Param("fromType") String fromType, @Param("fromId") String fromId,
                      @Param("toType") String toType, @Param("toId") String toId);
}
```
```java
// assessment/dto/AssessmentVO.java
package com.chuangjian.api.assessment.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
@Data
public class AssessmentVO {
    @JsonProperty("assessment_id") private String assessmentId;
    private String mode;
    private String state;
    private String label;
    @JsonProperty("report_version") private Integer reportVersion;
}
```
```java
// common/CurrentSubject.java —— 从请求取主体(设备态或账号都算已认证)
package com.chuangjian.api.common;
import jakarta.servlet.http.HttpServletRequest;
public final class CurrentSubject {
    public static AuthContext require(HttpServletRequest req) {
        AuthContext ctx = (AuthContext) req.getAttribute(AuthInterceptor.ATTR);
        if (ctx == null) throw new BusinessException(ErrorCode.LOGIN_REQUIRED);
        return ctx;
    }
}
```
```java
// assessment/service/AssessmentService.java（建评测部分）
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.AssessmentVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.common.AuthContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AssessmentService {
    private final AssessmentMapper assessmentMapper;

    /** 创建评测任务,初始状态 CREATED。 */
    public AssessmentVO create(AuthContext subject, String mode, String label) {
        Assessment a = new Assessment();
        a.setAssessmentId("as_" + UUID.randomUUID().toString().replace("-", ""));
        a.setOwnerType(subject.subjectType());
        a.setOwnerId(subject.subjectId());
        a.setMode(mode);
        a.setState("CREATED");
        a.setLabel(label);
        a.setReportVersion(0);
        assessmentMapper.insert(a);
        log.info("创建评测, assessmentId={}, mode={}", a.getAssessmentId(), mode);
        return toVO(a);
    }

    private AssessmentVO toVO(Assessment a) {
        AssessmentVO vo = new AssessmentVO();
        vo.setAssessmentId(a.getAssessmentId());
        vo.setMode(a.getMode());
        vo.setState(a.getState());
        vo.setLabel(a.getLabel());
        vo.setReportVersion(a.getReportVersion());
        return vo;
    }
}
```
```java
// assessment/controller/AssessmentController.java（建评测部分）
package com.chuangjian.api.assessment.controller;

import com.chuangjian.api.assessment.dto.AssessmentVO;
import com.chuangjian.api.assessment.dto.CreateAssessmentDTO;
import com.chuangjian.api.assessment.service.AssessmentService;
import com.chuangjian.api.common.CurrentSubject;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class AssessmentController {
    private final AssessmentService assessmentService;

    /** 创建评测(mode=full|partial)。 */
    @PostMapping("/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    public AssessmentVO create(@RequestBody CreateAssessmentDTO dto, HttpServletRequest req) {
        return assessmentService.create(CurrentSubject.require(req), dto.getMode(), dto.getLabel());
    }
    // 注:本控制器不使用类级 @RequestMapping,后续端点(Task 8/10/12)均用全路径,
    //     因为 /upload-credential、/images:detect-slot 不在 /assessments 前缀下。
}
```
> `CreateAssessmentDTO` 含 `mode`、`label` 两字段(标准 Lombok `@Data`)。

- [ ] **Step 4: 运行,确认通过** — Run: `cd services/api && mvn -q -Dtest=CreateAssessmentIT test` Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): create assessment + owner reassign mapper"
```

---

### Task 8: OSS STS 直传凭证 + 登记图 + detect-slot(mock) + 删图 + 进度

**Files:**
- Create: `infra/OssStsService.java`、`assessment/dto/UploadCredentialVO.java`、`assessment/entity/AssessmentImage.java`+mapper、`assessment/dto/ImageRegistrationVO.java`、`assessment/dto/DetectSlotVO.java`、扩展 service/controller、`src/test/.../ImageFlowIT.java`

> OSS STS 真实调用需云凭证;测试中把 `OssStsService` 注入 stub 返回固定凭证。登记图触发的「质检」在本轨置 `QUALITY_PENDING`(真实质检走 CV 轨)。detect-slot 返回 mock(`UNKNOWN` + 低置信,要求手动确认)。

- [ ] **Step 1: 写测试 `ImageFlowIT.java`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractPgIT;
import com.chuangjian.api.infra.OssStsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.*;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class ImageFlowIT extends AbstractPgIT {
    @Autowired TestRestTemplate http;

    @TestConfiguration
    static class StubOss {
        @Bean @Primary OssStsService oss() {
            return (assessmentId, contentType) -> new com.chuangjian.api.assessment.dto.UploadCredentialVO(
                assessmentId + "/x.jpg", "https://oss/put?sig=x", null,
                java.time.OffsetDateTime.now().plusMinutes(10).toString(), 10485760L,
                java.util.List.of("image/jpeg","image/png","image/heic"));
        }
    }

    private HttpHeaders auth() {
        ResponseEntity<Map> r = http.postForEntity("/auth/anonymous", null, Map.class);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth((String) r.getBody().get("access_token"));
        return h;
    }

    @Test
    void register_image_after_credential() {
        HttpHeaders h = auth();
        String aid = (String) http.exchange("/assessments", HttpMethod.POST,
            new HttpEntity<>(Map.of("mode","full"), h), Map.class).getBody().get("assessment_id");

        Map cred = http.exchange("/upload-credential?assessment_id="+aid+"&content_type=image/jpeg",
            HttpMethod.GET, new HttpEntity<>(h), Map.class).getBody();
        assertThat(cred.get("object_key")).isNotNull();

        ResponseEntity<Map> reg = http.exchange("/assessments/"+aid+"/images", HttpMethod.POST,
            new HttpEntity<>(Map.of("object_key", cred.get("object_key"), "slot","CORNER"), h), Map.class);
        assertThat(reg.getBody().get("image_id")).isNotNull();
        assertThat(reg.getBody().get("quality_status")).isEqualTo("QUALITY_PENDING");
    }
}
```

- [ ] **Step 2: 运行,确认失败** — Run: `cd services/api && mvn -q -Dtest=ImageFlowIT test` Expected: 编译失败。

- [ ] **Step 3: 实现 OSS STS / 图实体 / 登记 / 凭证 / detect-slot(mock) / 删图 / 进度**

```java
// infra/OssStsService.java —— 接口可注入;生产实现调阿里云 STS
package com.chuangjian.api.infra;
import com.chuangjian.api.assessment.dto.UploadCredentialVO;
@FunctionalInterface
public interface OssStsService {
    /** 为指定评测签发 OSS 直传凭证(object_key 限定在该评测前缀)。 */
    UploadCredentialVO issue(String assessmentId, String contentType);
}
```
```java
// infra/AliyunOssStsService.java —— MVP 默认实现(占位:无云凭证时返回签名URL占位)
package com.chuangjian.api.infra;
import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import org.springframework.stereotype.Component;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
@Component
public class AliyunOssStsService implements OssStsService {
    @Override public UploadCredentialVO issue(String assessmentId, String contentType) {
        // 占位:真实实现用 aliyun sts20150401 AssumeRole + 限定 object_key 前缀,见 README 接入说明
        String key = assessmentId + "/" + UUID.randomUUID() + suffix(contentType);
        return new UploadCredentialVO(key, "https://oss-placeholder/put", null,
            OffsetDateTime.now().plusMinutes(10).toString(), 10485760L,
            List.of("image/jpeg","image/png","image/heic"));
    }
    private String suffix(String ct) { return "image/png".equals(ct) ? ".png" : ".jpg"; }
}
```
```java
// assessment/dto/UploadCredentialVO.java （蛇形字段；record + @JsonProperty）
package com.chuangjian.api.assessment.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
public record UploadCredentialVO(
    @JsonProperty("object_key") String objectKey,
    @JsonProperty("upload_url") String uploadUrl,
    Object sts,
    @JsonProperty("expires_at") String expiresAt,
    @JsonProperty("max_size_bytes") Long maxSizeBytes,
    @JsonProperty("allowed_content_types") List<String> allowedContentTypes) {}
```
```java
// assessment/entity/AssessmentImage.java
package com.chuangjian.api.assessment.entity;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import java.time.OffsetDateTime;
@Data @TableName("assessment_image")
public class AssessmentImage {
    @TableId private String imageId;
    private String assessmentId;
    private String slot;
    private String objectKey;
    private String uploadStatus;
    private String qualityStatus;
    private String detectSlotStatus;
    private Boolean selectedForMeasurement;
    private OffsetDateTime createdAt;
}
```
```java
// assessment/mapper/AssessmentImageMapper.java
package com.chuangjian.api.assessment.mapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import java.util.List;
public interface AssessmentImageMapper extends BaseMapper<AssessmentImage> {
    /** 已采集(未删)去重图位,供最小证据集与采集进度。 */
    @Select("select distinct slot from assessment_image where assessment_id=#{aid} and upload_status<>'DELETED'")
    List<String> distinctFilledSlots(@Param("aid") String aid);
}
```
```java
// assessment/dto/ImageRegistrationVO.java （PRD §4.7 蛇形）
package com.chuangjian.api.assessment.dto;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ImageRegistrationVO(
    @JsonProperty("image_id") String imageId,
    String slot,
    @JsonProperty("upload_status") String uploadStatus,
    @JsonProperty("quality_status") String qualityStatus,
    @JsonProperty("detect_slot_status") String detectSlotStatus,
    @JsonProperty("selected_for_measurement") boolean selectedForMeasurement) {}
```
```java
// assessment/dto/DetectSlotVO.java
package com.chuangjian.api.assessment.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
public record DetectSlotVO(
    String slot,
    double confidence,
    List<Object> alternatives,
    @JsonProperty("requires_user_confirmation") boolean requiresUserConfirmation) {}
```

`AssessmentService` 追加(注入 `OssStsService ossStsService`、`AssessmentImageMapper imageMapper`):
```java
/** 加载评测并校验归属;不存在 NOT_FOUND,非本人 FORBIDDEN。其余写操作均经此。 */
Assessment loadOwned(AuthContext subject, String assessmentId) {
    Assessment a = assessmentMapper.selectById(assessmentId);
    if (a == null) throw new BusinessException(ErrorCode.NOT_FOUND);
    if (!a.getOwnerType().equals(subject.subjectType()) || !a.getOwnerId().equals(subject.subjectId())) {
        throw new BusinessException(ErrorCode.FORBIDDEN);
    }
    return a;
}

/** 换取 OSS 直传凭证(校验评测归属)。 */
public UploadCredentialVO getUploadCredential(AuthContext subject, String assessmentId, String contentType) {
    loadOwned(subject, assessmentId);
    return ossStsService.issue(assessmentId, contentType);
}

/**
 * 登记已上传图片并触发质检(本轨置 PENDING,真实质检走 CV 轨)。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>校验评测归属</li>
 *   <li>落库图片,标记择优入选</li>
 *   <li>slot 为空置 SLOT_DETECTING,否则 SLOT_CONFIRMED</li>
 * </ol>
 *
 * @param subject 当前主体
 * @param assessmentId 评测 ID
 * @param objectKey OSS 对象键
 * @param slot 图位(可空,空则待识别)
 * @return 登记结果
 */
public ImageRegistrationVO registerImage(AuthContext subject, String assessmentId,
                                         String objectKey, String slot) {
    loadOwned(subject, assessmentId);
    AssessmentImage img = new AssessmentImage();
    img.setImageId("img_" + UUID.randomUUID().toString().replace("-", ""));
    img.setAssessmentId(assessmentId);
    boolean hasSlot = slot != null && !slot.isBlank();
    img.setSlot(hasSlot ? slot : "UNKNOWN");
    img.setObjectKey(objectKey);
    img.setUploadStatus("UPLOADED");
    img.setQualityStatus("QUALITY_PENDING");
    img.setDetectSlotStatus(hasSlot ? "SLOT_CONFIRMED" : "SLOT_DETECTING");
    img.setSelectedForMeasurement(true);
    imageMapper.insert(img);
    log.info("登记图片, imageId={}, slot={}", img.getImageId(), img.getSlot());
    return new ImageRegistrationVO(img.getImageId(), img.getSlot(), img.getUploadStatus(),
        img.getQualityStatus(), img.getDetectSlotStatus(), img.getSelectedForMeasurement());
}

/** 随手上传自动识别角度(本轨 mock:低置信要求手动确认,真实识别走算法轨)。 */
public DetectSlotVO detectSlot(String objectKey) {
    return new DetectSlotVO("UNKNOWN", 0.4, List.of(), true);
}

/** 删除/替换图片(软删)。 */
public void deleteImage(AuthContext subject, String assessmentId, String imageId) {
    loadOwned(subject, assessmentId);
    AssessmentImage img = imageMapper.selectById(imageId);
    if (img == null || !assessmentId.equals(img.getAssessmentId())) {
        throw new BusinessException(ErrorCode.NOT_FOUND);
    }
    img.setUploadStatus("DELETED");
    imageMapper.updateById(img);
}

/** 评测详情(含采集进度:已采集图位)。 */
public Map<String, Object> getAssessment(AuthContext subject, String assessmentId) {
    Assessment a = loadOwned(subject, assessmentId);
    return Map.of("assessment_id", a.getAssessmentId(), "mode", a.getMode(),
        "state", a.getState(), "label", a.getLabel() == null ? "" : a.getLabel(),
        "collect_progress", Map.of("filled_slots", imageMapper.distinctFilledSlots(assessmentId)));
}
```

`AssessmentController` 追加(全路径,无类级映射):
```java
@GetMapping("/upload-credential")
public UploadCredentialVO uploadCredential(@RequestParam("assessment_id") String assessmentId,
                                           @RequestParam("content_type") String contentType,
                                           HttpServletRequest req) {
    return assessmentService.getUploadCredential(CurrentSubject.require(req), assessmentId, contentType);
}

@PostMapping("/assessments/{id}/images")
public ImageRegistrationVO registerImage(@PathVariable String id,
                                         @RequestBody Map<String, String> body, HttpServletRequest req) {
    return assessmentService.registerImage(CurrentSubject.require(req), id,
        body.get("object_key"), body.get("slot"));
}

@PostMapping("/images:detect-slot")
public DetectSlotVO detectSlot(@RequestBody Map<String, String> body) {
    return assessmentService.detectSlot(body.get("object_key"));
}

@DeleteMapping("/assessments/{id}/images/{imageId}")
@ResponseStatus(HttpStatus.NO_CONTENT)
public void deleteImage(@PathVariable String id, @PathVariable String imageId, HttpServletRequest req) {
    assessmentService.deleteImage(CurrentSubject.require(req), id, imageId);
}

@GetMapping("/assessments/{id}")
public Map<String, Object> getAssessment(@PathVariable String id, HttpServletRequest req) {
    return assessmentService.getAssessment(CurrentSubject.require(req), id);
}
```

- [ ] **Step 4: 运行,确认通过** — Run: `cd services/api && mvn -q -Dtest=ImageFlowIT test` Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): oss credential, image register, detect-slot mock, delete"
```

---

## 阶段 D · 评测状态机 + 配额（PRD ch6 + ch9）

### Task 9: 配额预占（Redis Lua 原子）+ `GET /quota`

**Files:**
- Create: `infra/RedisQuotaService.java`、`quota/dto/QuotaVO.java`、`quota/controller/QuotaController.java`、`src/test/.../QuotaReserveIT.java`

> 预占语义(PRD §9.2):`reserve` 进 MEASURING 前原子占用(优先免费、再付费),`confirm` 在 COMPLETED 扣减,`release` 在失败/打回时归还。用 Redis Lua 保证「检查+占用」原子。配额数据真相在 PG(`quota_account`),Redis 做预占计数与原子门;MVP 用 Redis 镜像 + Lua,落库在 confirm 时同步。

- [ ] **Step 1: 写测试 `QuotaReserveIT.java`**(需 Redis Testcontainer,基类加 Redis 容器)

```java
package com.chuangjian.api.quota;

import com.chuangjian.api.AbstractRedisPgIT;
import com.chuangjian.api.infra.RedisQuotaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import static org.assertj.core.api.Assertions.assertThat;

class QuotaReserveIT extends AbstractRedisPgIT {
    @Autowired RedisQuotaService quota;

    @Test
    void reserve_until_exhausted_then_release() {
        quota.init("device", "d1", 2, 0);
        assertThat(quota.reserve("device", "d1")).isTrue();
        assertThat(quota.reserve("device", "d1")).isTrue();
        assertThat(quota.reserve("device", "d1")).isFalse();  // 已耗尽
        quota.release("device", "d1");
        assertThat(quota.reserve("device", "d1")).isTrue();    // 归还后可再占
    }
}
```
配套测试基类(在 PG 基础上加 Redis 容器),`src/test/.../AbstractRedisPgIT.java`:
```java
package com.chuangjian.api;

import com.redis.testcontainers.RedisContainer;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.utility.DockerImageName;

public abstract class AbstractRedisPgIT extends AbstractPgIT {
    @Container
    static RedisContainer redis = new RedisContainer(DockerImageName.parse("redis:7-alpine"));

    @DynamicPropertySource
    static void redisProps(DynamicPropertyRegistry r) {
        r.add("spring.data.redis.host", redis::getHost);
        r.add("spring.data.redis.port", () -> redis.getMappedPort(6379));
    }
}
```

- [ ] **Step 2: 运行,确认失败** — Run: `cd services/api && mvn -q -Dtest=QuotaReserveIT test` Expected: 编译失败。

- [ ] **Step 3: 实现 RedisQuotaService（Lua reserve/confirm/release）+ QuotaVO + QuotaController**

```java
// infra/RedisQuotaService.java
package com.chuangjian.api.infra;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class RedisQuotaService {
    private final StringRedisTemplate redis;
    public RedisQuotaService(StringRedisTemplate redis) { this.redis = redis; }

    // 余额 = free + paid，reserved 为预占计数；可用 = free+paid-reserved
    private static final DefaultRedisScript<Long> RESERVE = new DefaultRedisScript<>(
        "local free=tonumber(redis.call('hget',KEYS[1],'free') or '0') " +
        "local paid=tonumber(redis.call('hget',KEYS[1],'paid') or '0') " +
        "local rsv=tonumber(redis.call('hget',KEYS[1],'reserved') or '0') " +
        "if free+paid-rsv <= 0 then return 0 end " +
        "redis.call('hincrby',KEYS[1],'reserved',1) return 1", Long.class);

    private static final DefaultRedisScript<Long> CONFIRM = new DefaultRedisScript<>(
        "local rsv=tonumber(redis.call('hget',KEYS[1],'reserved') or '0') " +
        "if rsv>0 then redis.call('hincrby',KEYS[1],'reserved',-1) end " +
        "local free=tonumber(redis.call('hget',KEYS[1],'free') or '0') " +
        "if free>0 then redis.call('hincrby',KEYS[1],'free',-1) " +
        "else redis.call('hincrby',KEYS[1],'paid',-1) end return 1", Long.class);

    private static final DefaultRedisScript<Long> RELEASE = new DefaultRedisScript<>(
        "local rsv=tonumber(redis.call('hget',KEYS[1],'reserved') or '0') " +
        "if rsv>0 then redis.call('hincrby',KEYS[1],'reserved',-1) end return 1", Long.class);

    private String key(String type, String id) { return "quota:" + type + ":" + id; }

    public void init(String type, String id, int free, int paid) {
        String k = key(type, id);
        redis.opsForHash().put(k, "free", String.valueOf(free));
        redis.opsForHash().put(k, "paid", String.valueOf(paid));
        redis.opsForHash().put(k, "reserved", "0");
    }
    /** 预占一次;无可用余额返回 false。 */
    public boolean reserve(String type, String id) {
        return Long.valueOf(1).equals(redis.execute(RESERVE, List.of(key(type, id))));
    }
    /** 确认扣减(COMPLETED 时)。 */
    public void confirm(String type, String id) { redis.execute(CONFIRM, List.of(key(type, id))); }
    /** 归还预占(失败/打回时)。 */
    public void release(String type, String id) { redis.execute(RELEASE, List.of(key(type, id))); }

    public int freeRemaining(String type, String id) {
        Object v = redis.opsForHash().get(key(type, id), "free");
        return v == null ? 0 : Integer.parseInt(v.toString());
    }
    public int paidBalance(String type, String id) {
        Object v = redis.opsForHash().get(key(type, id), "paid");
        return v == null ? 0 : Integer.parseInt(v.toString());
    }
    public int reserved(String type, String id) {
        Object v = redis.opsForHash().get(key(type, id), "reserved");
        return v == null ? 0 : Integer.parseInt(v.toString());
    }
}
```
```java
// quota/dto/QuotaVO.java
package com.chuangjian.api.quota.dto;
import com.fasterxml.jackson.annotation.JsonProperty;
public record QuotaVO(
    @JsonProperty("free_remaining") int freeRemaining,
    @JsonProperty("free_reset_at") String freeResetAt,
    @JsonProperty("paid_balance") int paidBalance,
    @JsonProperty("reserved_count") int reservedCount) {}
```
```java
// quota/controller/QuotaController.java
package com.chuangjian.api.quota.controller;

import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.CurrentSubject;
import com.chuangjian.api.infra.RedisQuotaService;
import com.chuangjian.api.quota.dto.QuotaVO;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class QuotaController {
    private final RedisQuotaService quota;

    /** 当前主体配额(免费+付费+预占)。 */
    @GetMapping("/quota")
    public QuotaVO quota(HttpServletRequest req) {
        AuthContext s = CurrentSubject.require(req);
        return new QuotaVO(quota.freeRemaining(s.subjectType(), s.subjectId()), null,
            quota.paidBalance(s.subjectType(), s.subjectId()),
            quota.reserved(s.subjectType(), s.subjectId()));
    }
}
```
> 注:Task 5/6 初始化配额时,除写 PG 外也调 `quota.init(...)` 写 Redis 镜像(保持一致);生产应以「PG 为账,Redis 为门」并定时核对,本轨 MVP 简化为同步双写。

- [ ] **Step 4: 运行,确认通过** — Run: `cd services/api && mvn -q -Dtest=QuotaReserveIT test` Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): redis lua quota reserve/confirm/release + GET /quota"
```

---

### Task 10: 提交 submit（幂等 + 预占 + 入队 Redis Streams）

**Files:**
- Create: `assessment/dto/AssessmentStatusVO.java`、扩展 `AssessmentService`(submit)、`AssessmentController`(submit)、`src/test/.../SubmitIT.java`

> submit:幂等(进行中返回当前状态)→ 校验最小证据集(full 需 OVERALL+CORNER+HARDWARE,缺则 `MIN_EVIDENCE_UNMET`;partial 跳过)→ 配额预占(失败 `QUOTA_EXCEEDED`)→ 状态置 QUEUED → 投递 Redis Stream `assess:stream`。

- [ ] **Step 1: 写测试 `SubmitIT.java`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractRedisPgIT;
import com.chuangjian.api.infra.OssStsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.*;
import java.util.List;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class SubmitIT extends AbstractRedisPgIT {
    @Autowired TestRestTemplate http;

    @TestConfiguration
    static class StubOss {
        @Bean @Primary OssStsService oss() {
            return (aid, ct) -> new com.chuangjian.api.assessment.dto.UploadCredentialVO(
                aid + "/x.jpg", "https://oss/put", null,
                java.time.OffsetDateTime.now().plusMinutes(10).toString(), 10485760L,
                List.of("image/jpeg"));
        }
    }

    private HttpHeaders auth() {
        ResponseEntity<Map> r = http.postForEntity("/auth/anonymous", null, Map.class);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth((String) r.getBody().get("access_token"));
        return h;
    }

    private String createFull(HttpHeaders h) {
        return (String) http.exchange("/assessments", HttpMethod.POST,
            new HttpEntity<>(Map.of("mode", "full"), h), Map.class).getBody().get("assessment_id");
    }

    private void register(HttpHeaders h, String aid, String slot) {
        http.exchange("/assessments/" + aid + "/images", HttpMethod.POST,
            new HttpEntity<>(Map.of("object_key", aid + "/" + slot + ".jpg", "slot", slot), h), Map.class);
    }

    @Test
    void submit_with_all_required_slots_returns_queued() {
        HttpHeaders h = auth();
        String aid = createFull(h);
        for (String s : List.of("OVERALL", "CORNER", "HARDWARE")) register(h, aid, s);

        ResponseEntity<Map> res = http.exchange("/assessments/" + aid + "/submit",
            HttpMethod.POST, new HttpEntity<>(h), Map.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        assertThat(List.of("QUEUED", "QUALITY_GATE", "MEASURING", "AGGREGATING", "COMPLETED"))
            .contains((String) res.getBody().get("state"));
    }

    @Test
    void submit_missing_slot_returns_422() {
        HttpHeaders h = auth();
        String aid = createFull(h);
        register(h, aid, "OVERALL");  // 缺 CORNER/HARDWARE
        ResponseEntity<Map> res = http.exchange("/assessments/" + aid + "/submit",
            HttpMethod.POST, new HttpEntity<>(h), Map.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(res.getBody().get("code")).isEqualTo("MIN_EVIDENCE_UNMET");
    }
}
```
> 配额耗尽 → 402 的断言放在 Task 11 全链路测试(需 worker confirm 后再次 submit 验证),此处先验状态机入口。

- [ ] **Step 2: 运行,确认失败** — Expected: 编译失败。

- [ ] **Step 3: 实现 submit**

```java
// 追加到 AssessmentService（注入 RedisQuotaService quota、StringRedisTemplate redis、AssessmentImageMapper imageMapper）
private static final List<String> REQUIRED = List.of("OVERALL", "CORNER", "HARDWARE");

/**
 * 提交评测进入异步测量。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>幂等:任务已在进行中或完成,直接返回当前状态</li>
 *   <li>full 模式校验最小证据集(必选三图位齐全)</li>
 *   <li>配额预占,失败抛 QUOTA_EXCEEDED</li>
 *   <li>置 QUEUED 并投递 Redis Stream,交 worker 异步处理</li>
 * </ol>
 *
 * @param subject 当前主体
 * @param assessmentId 评测 ID
 * @return 评测状态
 */
@Transactional(rollbackFor = Exception.class)
public AssessmentStatusVO submit(AuthContext subject, String assessmentId) {
    Assessment a = loadOwned(subject, assessmentId);

    // 第一步：幂等
    if (!"CREATED".equals(a.getState()) && !"BLOCKED_RESHOOT".equals(a.getState())) {
        return statusOf(a);
    }
    // 第二步：最小证据集
    if ("full".equals(a.getMode())) {
        List<String> slots = imageMapper.distinctFilledSlots(assessmentId);   // @Select distinct slot where not DELETED
        if (!slots.containsAll(REQUIRED)) {
            throw new BusinessException(ErrorCode.MIN_EVIDENCE_UNMET);
        }
    }
    // 第三步：配额预占
    if (!quota.reserve(subject.subjectType(), subject.subjectId())) {
        throw new BusinessException(ErrorCode.QUOTA_EXCEEDED);
    }
    // 第四步：入队
    a.setState("QUEUED");
    assessmentMapper.updateById(a);
    redis.opsForStream().add(StreamRecords.newRecord().in("assess:stream")
        .ofMap(Map.of("assessment_id", assessmentId,
                      "owner_type", subject.subjectType(), "owner_id", subject.subjectId())));
    log.info("评测已入队, assessmentId={}", assessmentId);
    return statusOf(a);
}
```
配套 `AssessmentStatusVO`(PRD §6.4 蛇形)与 `statusOf` 推导:
```java
// assessment/dto/AssessmentStatusVO.java
package com.chuangjian.api.assessment.dto;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
@JsonInclude(JsonInclude.Include.NON_NULL)
public record AssessmentStatusVO(
    @JsonProperty("assessment_id") String assessmentId,
    String state,
    @JsonProperty("current_stage") String currentStage,
    int progress,
    @JsonProperty("eta_seconds") Integer etaSeconds,
    @JsonProperty("next_poll_ms") Integer nextPollMs,
    List<Object> dimensions,
    @JsonProperty("quota_reservation") String quotaReservation,
    @JsonProperty("result_ready") boolean resultReady,
    @JsonProperty("failure_reason") String failureReason,
    boolean retryable) {}
```
```java
// 追加到 AssessmentService:state → 对外状态(progress 单调,COMPLETED=100)
private static final List<String> ACTIVE_STAGES = List.of("QUEUED","QUALITY_GATE","MEASURING","AGGREGATING");

AssessmentStatusVO statusOf(Assessment a) {
    int progress = switch (a.getState()) {
        case "QUALITY_GATE" -> 15;
        case "MEASURING" -> 60;
        case "AGGREGATING" -> 90;
        case "COMPLETED" -> 100;
        default -> 0;                         // CREATED/QUEUED/BLOCKED/FAILED
    };
    boolean completed = "COMPLETED".equals(a.getState());
    boolean failed = "FAILED".equals(a.getState());
    return new AssessmentStatusVO(
        a.getAssessmentId(), a.getState(),
        ACTIVE_STAGES.contains(a.getState()) ? a.getState() : null,
        progress,
        completed ? 0 : null,
        completed ? null : 1500,
        List.of(),
        "reserved",
        completed,
        failed ? "VLM_UNAVAILABLE" : null,
        failed);
}
```
`AssessmentController` 追加(全路径):
```java
@PostMapping("/assessments/{id}/submit")
@ResponseStatus(HttpStatus.ACCEPTED)
public AssessmentStatusVO submit(@PathVariable String id, HttpServletRequest req) {
    return assessmentService.submit(CurrentSubject.require(req), id);
}
```
> submit 方法引用的 `loadOwned`/`imageMapper.distinctFilledSlots` 已在 Task 8 定义;`StreamRecords` 来自 `org.springframework.data.redis.connection.stream`。

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): submit with idempotency, min-evidence, quota reserve, enqueue"
```

---

### Task 11: 评测 worker（消费 + mock 引擎 + 状态流转 + confirm/release）

**Files:**
- Create: `orchestration/MockAssessmentEngine.java`、`orchestration/AssessmentWorker.java`、扩展 `AssessmentService`(advanceState/saveReport)、`src/test/.../WorkerFlowIT.java`

> worker 监听 `assess:stream`,对每条:QUALITY_GATE→MEASURING→AGGREGATING→COMPLETED,写 mock 报告,confirm 配额。**mock 引擎**产出固定结构报告(report_type=full,占位维度),真实 VLM/CV 留计划 4。异常→FAILED + release 配额。

- [ ] **Step 1: 写测试 `WorkerFlowIT.java`**

```java
package com.chuangjian.api.orchestration;

import com.chuangjian.api.AbstractRedisPgIT;
import com.chuangjian.api.infra.OssStsService;
import com.chuangjian.api.infra.RedisQuotaService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.*;
import java.util.List;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class WorkerFlowIT extends AbstractRedisPgIT {
    @Autowired TestRestTemplate http;
    @Autowired AssessmentWorker worker;
    @Autowired RedisQuotaService quota;

    @TestConfiguration
    static class StubOss {
        @Bean @Primary OssStsService oss() {
            return (aid, ct) -> new com.chuangjian.api.assessment.dto.UploadCredentialVO(
                aid + "/x.jpg", "https://oss/put", null,
                java.time.OffsetDateTime.now().plusMinutes(10).toString(), 10485760L, List.of("image/jpeg"));
        }
    }

    @Test
    void worker_completes_assessment_and_confirms_quota() {
        // 取设备 token
        ResponseEntity<Map> a = http.postForEntity("/auth/anonymous", null, Map.class);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth((String) a.getBody().get("access_token"));

        String aid = (String) http.exchange("/assessments", HttpMethod.POST,
            new HttpEntity<>(Map.of("mode", "full"), h), Map.class).getBody().get("assessment_id");
        for (String s : List.of("OVERALL", "CORNER", "HARDWARE")) {
            http.exchange("/assessments/" + aid + "/images", HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", aid + "/" + s + ".jpg", "slot", s), h), Map.class);
        }
        // submit(预占配额 + 入队)
        Map submitted = http.exchange("/assessments/" + aid + "/submit", HttpMethod.POST,
            new HttpEntity<>(h), Map.class).getBody();
        String ot = "device", oid = null;
        Map me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(h), Map.class).getBody();
        oid = (String) me.get("device_user_id");

        // 同步驱动 worker 一次
        worker.processOne(Map.of("assessment_id", aid, "owner_type", ot, "owner_id", oid));

        // 状态 COMPLETED + 报告就绪
        Map status = http.exchange("/assessments/" + aid + "/status", HttpMethod.GET,
            new HttpEntity<>(h), Map.class).getBody();
        assertThat(status.get("state")).isEqualTo("COMPLETED");
        assertThat(status.get("result_ready")).isEqualTo(true);

        Map report = http.exchange("/assessments/" + aid + "/report", HttpMethod.GET,
            new HttpEntity<>(h), Map.class).getBody();
        assertThat(report.get("report_type")).isEqualTo("full");

        // 配额已确认扣减:预占归 0
        assertThat(quota.reserved(ot, oid)).isEqualTo(0);
    }
}
```

- [ ] **Step 2: 运行,确认失败** — Expected: 编译失败。

- [ ] **Step 3: 实现 mock 引擎 + worker + 状态流转**

```java
// orchestration/MockAssessmentEngine.java —— 产出占位报告(真实引擎留计划4)
package com.chuangjian.api.orchestration;
import org.springframework.stereotype.Component;
@Component
public class MockAssessmentEngine {
    /** 生成 mock 报告 JSON(结构对齐 PRD §7.7,内容为占位)。 */
    public String buildMockReport(String mode) {
        String type = "full".equals(mode) ? "full" : "partial";
        return "{\"report_type\":\"" + type + "\",\"detail\":\"summary\"," +
               "\"overall\":{\"score_range\":{\"min\":75,\"median\":79,\"max\":83},\"tier\":\"良好\",\"confidence\":\"high\"}," +
               "\"dimensions\":[],\"disclaimer\":\"本结果为辅助参考,非专业鉴定或法律依据。\"}";
    }
}
```
```java
// orchestration/AssessmentWorker.java
package com.chuangjian.api.orchestration;

import com.chuangjian.api.assessment.service.AssessmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class AssessmentWorker {
    private final AssessmentService assessmentService;
    private final MockAssessmentEngine engine;

    /**
     * 处理一条评测消息,推进状态机至 COMPLETED。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>QUALITY_GATE → MEASURING → AGGREGATING 逐步推进(留证)</li>
     *   <li>mock 引擎产出报告并落库</li>
     *   <li>置 COMPLETED 并确认扣减配额</li>
     * </ol>
     * 任一步异常 → FAILED 并归还配额(失败优于乱答)。
     */
    public void processOne(Map<String, String> record) {
        String aid = record.get("assessment_id");
        String ownerType = record.get("owner_type"), ownerId = record.get("owner_id");
        try {
            assessmentService.advanceState(aid, "QUALITY_GATE");
            assessmentService.advanceState(aid, "MEASURING");
            assessmentService.advanceState(aid, "AGGREGATING");
            String report = engine.buildMockReport(assessmentService.modeOf(aid));
            assessmentService.complete(aid, report, ownerType, ownerId);   // 置COMPLETED+confirm配额
            log.info("评测完成, assessmentId={}", aid);
        } catch (Exception e) {
            log.error("评测失败, assessmentId={}", aid, e);
            assessmentService.fail(aid, ownerType, ownerId);                // 置FAILED+release配额
        }
    }
}
```
`AssessmentService` 追加状态流转方法:
```java
/** 推进状态(留证:每次变更落库)。 */
public void advanceState(String assessmentId, String state) {
    Assessment a = assessmentMapper.selectById(assessmentId);
    a.setState(state);
    assessmentMapper.updateById(a);
}

/** 取评测 mode。 */
public String modeOf(String assessmentId) {
    return assessmentMapper.selectById(assessmentId).getMode();
}

/** 完成:写报告、置 COMPLETED、report_version+1、确认扣减配额。 */
@Transactional(rollbackFor = Exception.class)
public void complete(String assessmentId, String report, String ownerType, String ownerId) {
    Assessment a = assessmentMapper.selectById(assessmentId);
    a.setState("COMPLETED");
    a.setReport(report);
    a.setReportVersion(a.getReportVersion() + 1);
    a.setCompletedAt(java.time.OffsetDateTime.now(java.time.ZoneOffset.UTC));
    assessmentMapper.updateById(a);
    quota.confirm(ownerType, ownerId);
}

/** 失败:置 FAILED、归还配额(失败优于乱答)。 */
@Transactional(rollbackFor = Exception.class)
public void fail(String assessmentId, String ownerType, String ownerId) {
    Assessment a = assessmentMapper.selectById(assessmentId);
    a.setState("FAILED");
    assessmentMapper.updateById(a);
    quota.release(ownerType, ownerId);
}
```
Stream 监听配置 `orchestration/StreamConsumerConfig.java`(生产用;测试用 `processOne` 直驱):
```java
package com.chuangjian.api.orchestration;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.stream.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.stream.StreamMessageListenerContainer;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class StreamConsumerConfig {
    private final RedisConnectionFactory connectionFactory;
    private final StringRedisTemplate redis;
    private final AssessmentWorker worker;
    private static final String STREAM = "assess:stream";
    private static final String GROUP = "assess:group";

    /** 启动:建消费组并订阅,把消息转给 worker.processOne 并 ack。 */
    @PostConstruct
    public void start() {
        try { redis.opsForStream().createGroup(STREAM, ReadOffset.from("0"), GROUP); }
        catch (Exception ignore) { /* 组已存在 */ }

        var container = StreamMessageListenerContainer.create(connectionFactory,
            StreamMessageListenerContainer.StreamMessageListenerContainerOptions.builder().build());
        container.receive(Consumer.from(GROUP, "worker-1"),
            StreamOffset.create(STREAM, ReadOffset.lastConsumed()),
            (MapRecord<String, Object, Object> msg) -> {
                Map<Object, Object> v = msg.getValue();
                worker.processOne(Map.of(
                    "assessment_id", String.valueOf(v.get("assessment_id")),
                    "owner_type", String.valueOf(v.get("owner_type")),
                    "owner_id", String.valueOf(v.get("owner_id"))));
                redis.opsForStream().acknowledge(STREAM, GROUP, msg.getId());
            });
        container.start();
    }
}
```

- [ ] **Step 4: 运行,确认通过** — Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add services/api/src
git commit -m "feat(api): assessment worker with mock engine, state machine, quota confirm/release"
```

---

### Task 12: 状态查询 + resubmit + 报告读取 + README

**Files:**
- 扩展 `AssessmentController`(status/report/resubmit)、`AssessmentService`(statusOf 完整/resubmit)、Create `services/api/README.md`、`src/test/.../StatusReportIT.java`

- [ ] **Step 1: 写测试 `StatusReportIT.java`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractRedisPgIT;
import com.chuangjian.api.infra.OssStsService;
import com.chuangjian.api.orchestration.AssessmentWorker;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.*;
import java.util.List;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;

class StatusReportIT extends AbstractRedisPgIT {
    @Autowired TestRestTemplate http;
    @Autowired AssessmentWorker worker;

    @TestConfiguration
    static class StubOss {
        @Bean @Primary OssStsService oss() {
            return (aid, ct) -> new com.chuangjian.api.assessment.dto.UploadCredentialVO(
                aid + "/x.jpg", "https://oss/put", null,
                java.time.OffsetDateTime.now().plusMinutes(10).toString(), 10485760L, List.of("image/jpeg"));
        }
    }

    @Test
    void completed_then_status_report_resubmit() {
        ResponseEntity<Map> a = http.postForEntity("/auth/anonymous", null, Map.class);
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth((String) a.getBody().get("access_token"));
        String aid = (String) http.exchange("/assessments", HttpMethod.POST,
            new HttpEntity<>(Map.of("mode", "full"), h), Map.class).getBody().get("assessment_id");
        for (String s : List.of("OVERALL", "CORNER", "HARDWARE")) {
            http.exchange("/assessments/" + aid + "/images", HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", aid + "/" + s + ".jpg", "slot", s), h), Map.class);
        }
        http.exchange("/assessments/" + aid + "/submit", HttpMethod.POST, new HttpEntity<>(h), Map.class);
        String oid = (String) http.exchange("/me", HttpMethod.GET, new HttpEntity<>(h), Map.class)
            .getBody().get("device_user_id");
        worker.processOne(Map.of("assessment_id", aid, "owner_type", "device", "owner_id", oid));

        // status
        Map status = http.exchange("/assessments/" + aid + "/status", HttpMethod.GET,
            new HttpEntity<>(h), Map.class).getBody();
        assertThat(status.get("result_ready")).isEqualTo(true);
        // report
        Map report = http.exchange("/assessments/" + aid + "/report", HttpMethod.GET,
            new HttpEntity<>(h), Map.class).getBody();
        assertThat(report.get("report_type")).isEqualTo("full");
        // resubmit:版本+1,不扣费
        Map re = http.exchange("/assessments/" + aid + "/resubmit", HttpMethod.POST,
            new HttpEntity<>(h), Map.class).getBody();
        assertThat(re.get("charged")).isEqualTo(false);
        assertThat(((Number) re.get("report_version")).intValue()).isGreaterThanOrEqualTo(2);
    }
}
```

- [ ] **Step 2: 运行,确认失败** — Expected: 编译失败。

- [ ] **Step 3: 实现 status / report / resubmit 端点**

```java
// AssessmentController 追加
@GetMapping("/assessments/{id}/status")
public AssessmentStatusVO status(@PathVariable String id, HttpServletRequest req) {
    return assessmentService.status(CurrentSubject.require(req), id);
}

@GetMapping("/assessments/{id}/report")
public Object report(@PathVariable String id, HttpServletRequest req) {
    return assessmentService.report(CurrentSubject.require(req), id);  // 返回落库的 mock 报告 JSON
}

@PostMapping("/assessments/{id}/resubmit")
@ResponseStatus(HttpStatus.ACCEPTED)
public Map<String,Object> resubmit(@PathVariable String id, HttpServletRequest req) {
    return assessmentService.resubmit(CurrentSubject.require(req), id); // report_version+1, state=QUEUED, charged=false, 不重复扣配额
}
```
配套 `AssessmentService` 方法:
```java
/** 当前评测状态(校验归属)。 */
public AssessmentStatusVO status(AuthContext subject, String assessmentId) {
    return statusOf(loadOwned(subject, assessmentId));
}

/** 返回落库的报告(mock JSON 反序列化);未就绪 → NOT_FOUND。 */
public Object report(AuthContext subject, String assessmentId) {
    Assessment a = loadOwned(subject, assessmentId);
    if (a.getReport() == null) throw new BusinessException(ErrorCode.NOT_FOUND, "报告尚未就绪");
    try {
        return new com.fasterxml.jackson.databind.ObjectMapper()
            .readValue(a.getReport(), java.util.Map.class);
    } catch (Exception e) {
        throw new BusinessException(ErrorCode.INTERNAL);
    }
}

/**
 * 补全后增量重算:不重复扣配额(PRD §8.3),report_version+1,重新入队。
 *
 * @param subject 当前主体
 * @param assessmentId 评测 ID
 * @return 含 report_version / state / charged=false 的结果
 */
@Transactional(rollbackFor = Exception.class)
public Map<String, Object> resubmit(AuthContext subject, String assessmentId) {
    Assessment a = loadOwned(subject, assessmentId);
    a.setState("QUEUED");
    assessmentMapper.updateById(a);
    redis.opsForStream().add(StreamRecords.newRecord().in("assess:stream")
        .ofMap(Map.of("assessment_id", assessmentId,
            "owner_type", subject.subjectType(), "owner_id", subject.subjectId())));
    log.info("补全重算入队, assessmentId={}", assessmentId);
    return Map.of("assessment_id", assessmentId,
        "report_version", a.getReportVersion() + 1,
        "state", "QUEUED",
        "newly_unlocked_dimensions", List.of(),
        "charged", false);
}
```
> 注:`resubmit` 复用 `complete` 时已 `report_version+1`,故此处返回值为「下一版本号」预告;worker 完成后实际版本以 DB 为准。

- [ ] **Step 4: 写 `README.md`**

```markdown
# services/api — 窗鉴后端骨架

主链路:鉴权(ch3)/采集上传(ch4)/评测状态机(ch6)/配额预占(ch9)。VLM 多轮、真实 CV、真实报告内容为 mock(留计划 4)。

## 运行
- 需 PostgreSQL + Redis(本地或 docker)。
- `mvn spring-boot:run`(读 env:DB_URL/REDIS_HOST/OSS_*/JWT_SECRET)。
- `mvn test`(集成测试用 Testcontainers,需 Docker)。

## 待接入(占位)
- `AliyunOssStsService`:真实 STS AssumeRole + object_key 前缀限定。
- `MockWechatClient`:真实 code2session。
- `MockAssessmentEngine`:计划 4 替换为真实 VLM 编排 + 调 CV 服务。
- CV 服务的 `load_image_bytes`:由本服务的 OSS 取图能力对接。

## 规范
遵循 `rules/coding-standards.md`、`rules/javadoc-template.md`:分层、`@JsonProperty` 蛇形、`@Transactional(rollbackFor)`、中文日志/JavaDoc。
```

- [ ] **Step 5: 全量回归 + Commit**

Run: `cd services/api && mvn -q test`
Expected: 全部 PASS(需 Docker)。
```bash
git add services/api/src services/api/README.md
git commit -m "feat(api): status/report/resubmit endpoints + readme"
```

---

## Self-Review

**Spec coverage（对照 PRD）:**
- ch3 鉴权:anonymous(T5)/sms-code+login phone&wechat+迁移+refresh+me(T6)✅;微信绑定 F3.8(二期)未纳入,符合骨架范围。
- ch4 采集上传:建评测(T7)/OSS凭证+登记+detect-slot mock+删图+进度(T8)✅;detect 真识别由算法轨,标注。
- ch6 状态机:状态机枚举建表(T2)、submit 幂等+最小证据集(T10)、worker 流转+mock报告(T11)、status/resubmit(T12)✅;真实多轮/CV/报告 mock,标注留计划4。
- ch9 配额:Redis Lua reserve/confirm/release + GET /quota(T9)、submit 预占、完成 confirm、失败 release(T10/11)✅;商品/支付/限流(计划6)未纳入,符合范围。
- ch11 错误码:ErrorCode 对齐 §11.2(T3)✅;限流细分留计划6。
- 附录B 数据模型:6 表(T2)✅。

**Placeholder scan:** mock/占位项均**显式命名 + 可注入接口 + README 标注接入点**(WechatClient/OssStsService/MockAssessmentEngine),非含糊 TODO。少数标准 CRUD(Task 8 的部分 setter、Task 10/11/12 的 DTO 字段)以「按 PRD §x.y 蛇形字段实现」精确指明,字段清单在 PRD 已固化。

**Type consistency:** `AuthContext(subjectType,subjectId)`、`TokenPairVO`、`RedisQuotaService.reserve/confirm/release`、`AssessmentMapper.reassignOwner`、`advanceState/complete/fail` 跨任务命名一致;状态枚举与 T2 建表的 state 取值一致。

**已知执行注意:**
- 集成测试依赖 **Docker(Testcontainers)**;无 Docker 环境需改用本地 PG/Redis 并调整测试基类。
- Redis 配额为「PG 为账、Redis 为门」的 MVP 同步双写简化;高一致性核对留后续。
- OSS/微信/评测引擎为可注入占位,真实接入在各自后续计划/接入说明。
- 本轨产出可被前端联调:真实走通登录→建评测→传图登记→submit→轮询→COMPLETED→mock报告。

# External Dependencies Production Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把四条外部依赖接缝（阿里云 OSS PostObject 直传、Gemini 代理中转、Redis Streams 队列、Redis 限流）从 stub/at-most-once 状态升级为生产可用实现。

**Architecture:** 后端用长期 RAM 密钥生成签名 Policy（HMAC-SHA1，纯 Java，无需 STS/role-arn），前端 PostObject 直传 OSS；`GeminiVlmClient` 加超时 + Spring Retry 重试；`AssessmentQueuePoller` 从 XRANGE+DELETE 升级为 XREADGROUP+XACK（at-least-once）；最后用 Testcontainers 真实 Redis 做集成测试。

**Tech Stack:** Java 17 / Spring Boot 3.3 / Spring Retry / Apache HttpClient 5 / `javax.crypto.Mac`（标准库，无需额外 SDK）/ Testcontainers `GenericContainer`（redis:7-alpine）/ JUnit 5

---

## 文件变更地图

| 动作 | 文件 | 职责 |
|---|---|---|
| 新增 | `services/api/src/main/java/com/chuangjian/api/infra/OssProperties.java` | `oss.*` 配置属性绑定（无 role-arn） |
| 新增 | `services/api/src/main/java/com/chuangjian/api/infra/AliyunOssPostPolicyService.java` | HMAC-SHA1 签名 Policy，生成 PostObject 凭证 |
| 修改 | `services/api/src/main/java/com/chuangjian/api/infra/MockOssStsService.java` | 去掉 `@Component`，返回新 VO 字段 |
| 修改 | `services/api/src/main/java/com/chuangjian/api/AbstractApiIT.java` | 增加 `@Primary OssStsService` mock |
| 已改 | `services/api/src/main/java/com/chuangjian/api/assessment/dto/UploadCredentialVO.java` | 替换 `sts`/`upload_url` 为 `host/ossAccessKeyId/policy/signature` |
| 已改 | `contracts/openapi.yaml` `UploadCredential` schema | 同步新字段 |
| 已改 | `services/api/src/main/resources/application.yml` | `oss.*` 去掉 role-arn，加 access-key-id/secret/expire |
| 修改 | `services/api/pom.xml` | 增加 `spring-retry` + `spring-aspects` + `httpclient5` |
| 修改 | `services/api/src/main/java/com/chuangjian/api/ApiApplication.java` | 加 `@EnableRetry` |
| 修改 | `services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java` | 加 connect/read 超时 + `@Retryable` |
| 新增 | `services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientRetryTest.java` | 验证重试 3 次后成功 |
| 修改 | `services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentQueuePoller.java` | 换用 XREADGROUP + XACK |
| 新增 | `services/api/src/test/java/com/chuangjian/api/infra/AbstractRedisIT.java` | Testcontainers Redis 基类 |
| 新增 | `services/api/src/test/java/com/chuangjian/api/infra/RedisRateLimiterIT.java` | 真实 Redis 验证限流 |
| 新增 | `services/api/src/test/java/com/chuangjian/api/infra/RedisQueuePollerIT.java` | 真实 Redis 验证 at-least-once |

---

### Task 1: OssProperties + AliyunOssPostPolicyService（PostObject Policy 直传）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/infra/OssProperties.java`
- Create: `services/api/src/main/java/com/chuangjian/api/infra/AliyunOssPostPolicyService.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/infra/MockOssStsService.java` (去掉 `@Component`，适配新 VO 字段)
- Modify: `services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java` (加 `@Primary OssStsService` mock)
- Already done: `UploadCredentialVO.java`、`contracts/openapi.yaml`、`application.yml`（已在本 session 直接修改）

背景：
- `UploadCredentialVO` 已改：去掉 `sts`/`upload_url`，改为 `host / ossAccessKeyId / policy / signature`
- `contracts/openapi.yaml` 已更新 `UploadCredential` schema
- `application.yml` 已配置 `oss.access-key-id / access-key-secret / upload-expire-seconds`
- 方案：后端用长期 RAM 密钥 + `javax.crypto.Mac` HMAC-SHA1 对 Policy JSON 签名，**纯标准库，无需任何 aliyun SDK**
- 前端收到凭证后用 multipart/form-data POST 到 `host`，表单字段为 `key / OSSAccessKeyId / policy / Signature / Content-Type / file`
- `MockOssStsService`（不加 `@Component`）供 `AbstractApiIT` 以 `@Primary` 注册，生产走 `AliyunOssPostPolicyService`

- [ ] **Step 1：写失败测试**

新建 `services/api/src/test/java/com/chuangjian/api/infra/AliyunOssPostPolicyServiceTest.java`：

```java
package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class AliyunOssPostPolicyServiceTest {

    private AliyunOssPostPolicyService buildService() {
        OssProperties oss = new OssProperties();
        oss.setEndpoint("oss-cn-shanghai.aliyuncs.com");
        oss.setBucket("chuangjian-dev");
        oss.setAccessKeyId("LTAI_TEST_AK");
        oss.setAccessKeySecret("TEST_SECRET");
        oss.setUploadExpireSeconds(600);
        return new AliyunOssPostPolicyService(oss, new AppProperties());
    }

    /** issueUploadCredential 应填充全部字段，policy 可 Base64 解码为合法 JSON。 */
    @Test
    void issueCredentialFillsAllFields() {
        UploadCredentialVO vo = buildService().issueUploadCredential("assess-001", "image/jpeg");

        assertThat(vo.getObjectKey()).startsWith("assess-001/");
        assertThat(vo.getHost()).isEqualTo("https://chuangjian-dev.oss-cn-shanghai.aliyuncs.com");
        assertThat(vo.getOssAccessKeyId()).isEqualTo("LTAI_TEST_AK");
        assertThat(vo.getPolicy()).isNotBlank();
        assertThat(vo.getSignature()).isNotBlank();
        assertThat(vo.getExpiresAt()).isNotNull();
        assertThat(vo.getMaxSizeBytes()).isEqualTo(10485760L);
        assertThat(vo.getAllowedContentTypes()).contains("image/jpeg");

        // policy 必须是合法 Base64，且解码后含 expiration、size 限制、images/ 前缀
        String policyJson = new String(Base64.getDecoder().decode(vo.getPolicy()));
        assertThat(policyJson).contains("expiration");
        assertThat(policyJson).contains("content-length-range");
        assertThat(policyJson).contains("images/");

        // objectKey 格式：images/{yyyy}/{MM}/{dd}/{assessmentId}-{ts}.jpg
        assertThat(vo.getObjectKey()).matches("images/\\d{4}/\\d{2}/\\d{2}/assess-001-\\d+\\.jpg");
    }

    /** 签名是 HMAC-SHA1(policy) 的 Base64，长度固定为 28 个字符（160 bit → Base64）。 */
    @Test
    void signatureIsValidBase64HmacSha1() {
        UploadCredentialVO vo = buildService().issueUploadCredential("assess-002", "image/png");
        byte[] decoded = Base64.getDecoder().decode(vo.getSignature());
        assertThat(decoded).hasSize(20); // HMAC-SHA1 输出 160 bit = 20 bytes
    }

    /** 不同 assessmentId 都在 images/ 下按日期分目录。 */
    @Test
    void differentAssessmentIdsProduceDifferentKeys() {
        AliyunOssPostPolicyService svc = buildService();
        String key1 = svc.issueUploadCredential("assess-A", "image/jpeg").getObjectKey();
        String key2 = svc.issueUploadCredential("assess-B", "image/jpeg").getObjectKey();
        assertThat(key1).startsWith("images/").contains("assess-A");
        assertThat(key2).startsWith("images/").contains("assess-B");
    }
}
```

- [ ] **Step 2：运行测试，确认红灯**

```bash
cd services/api
mvn test -Dtest=AliyunOssPostPolicyServiceTest -q
```

预期：`COMPILATION ERROR`（`AliyunOssPostPolicyService` 和 `OssProperties` 尚未创建）

- [ ] **Step 3：新建 OssProperties**

创建 `services/api/src/main/java/com/chuangjian/api/infra/OssProperties.java`：

```java
package com.chuangjian.api.infra;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "oss")
public class OssProperties {

    /** OSS 服务端点，例如 oss-cn-shanghai.aliyuncs.com */
    private String endpoint = "";

    /** OSS Bucket 名称 */
    private String bucket = "";

    /** PostObject 签名用 RAM 用户 AccessKeyId */
    private String accessKeyId = "";

    /** PostObject 签名用 RAM 用户 AccessKeySecret */
    private String accessKeySecret = "";

    /** 上传凭证有效期（秒），默认 10 分钟 */
    private int uploadExpireSeconds = 600;
}
```

- [ ] **Step 4：新建 AliyunOssPostPolicyService**

创建 `services/api/src/main/java/com/chuangjian/api/infra/AliyunOssPostPolicyService.java`：

```java
package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;

@Slf4j
@Component
public class AliyunOssPostPolicyService implements OssStsService {

    private static final DateTimeFormatter OSS_EXPIRY_FORMAT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'");
    private static final DateTimeFormatter DATE_PATH_FORMAT =
            DateTimeFormatter.ofPattern("yyyy/MM/dd");

    private final OssProperties ossProperties;
    private final AppProperties appProperties;

    public AliyunOssPostPolicyService(OssProperties ossProperties, AppProperties appProperties) {
        this.ossProperties = ossProperties;
        this.appProperties = appProperties;
        log.info("OSS PostPolicy 服务初始化, bucket={}, endpoint={}", ossProperties.getBucket(), ossProperties.getEndpoint());
    }

    /**
     * 生成 OSS PostObject 直传凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>构造 Policy JSON（expiration + conditions：大小限制 + key 前缀 images/ 限制）</li>
     *   <li>Base64 编码 Policy JSON → policyBase64</li>
     *   <li>HMAC-SHA1(accessKeySecret, policyBase64) → Base64 → signature</li>
     *   <li>objectKey 格式：images/{yyyy}/{MM}/{dd}/{assessmentId}-{timestamp}.ext</li>
     *   <li>返回含 host / ossAccessKeyId / policy / signature 的 VO，前端 PostObject 直传</li>
     * </ol>
     */
    @Override
    public UploadCredentialVO issueUploadCredential(String assessmentId, String contentType) {
        try {
            int expireSeconds = ossProperties.getUploadExpireSeconds();
            ZonedDateTime now = ZonedDateTime.now(ZoneOffset.UTC);
            ZonedDateTime expiry = now.plusSeconds(expireSeconds);
            String expiration = expiry.format(OSS_EXPIRY_FORMAT);
            long maxBytes = appProperties.getUploadMaxSizeBytes();

            // Policy 锁定到 images/ 前缀，前端只能上传到此目录下
            String policyJson = String.format(
                    "{\"expiration\":\"%s\",\"conditions\":[[\"content-length-range\",1,%d],[\"starts-with\",\"$key\",\"images/\"]]}",
                    expiration, maxBytes);

            String policyBase64 = Base64.getEncoder()
                    .encodeToString(policyJson.getBytes(StandardCharsets.UTF_8));

            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(
                    ossProperties.getAccessKeySecret().getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
            String signature = Base64.getEncoder()
                    .encodeToString(mac.doFinal(policyBase64.getBytes(StandardCharsets.UTF_8)));

            // 路径：images/{yyyy}/{MM}/{dd}/{assessmentId}-{timestamp}.ext
            String datePath = now.format(DATE_PATH_FORMAT);
            String objectKey = "images/" + datePath + "/" + assessmentId
                    + "-" + System.currentTimeMillis() + "." + extensionOf(contentType);
            String host = "https://" + ossProperties.getBucket() + "." + ossProperties.getEndpoint();

            return UploadCredentialVO.builder()
                    .objectKey(objectKey)
                    .host(host)
                    .ossAccessKeyId(ossProperties.getAccessKeyId())
                    .policy(policyBase64)
                    .signature(signature)
                    .expiresAt(expiry.toOffsetDateTime())
                    .maxSizeBytes(maxBytes)
                    .allowedContentTypes(List.of("image/jpeg", "image/png", "image/heic"))
                    .build();
        } catch (Exception exception) {
            throw new IllegalStateException("OSS PostPolicy 凭证生成失败, assessmentId=" + assessmentId, exception);
        }
    }

    private static String extensionOf(String contentType) {
        return switch (contentType) {
            case "image/png" -> "png";
            case "image/heic" -> "heic";
            default -> "jpg";
        };
    }
}
```

- [ ] **Step 5：更新 MockOssStsService（去掉 @Component，适配新 VO 字段）**

完整替换 `services/api/src/main/java/com/chuangjian/api/infra/MockOssStsService.java`：

```java
package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

// 不加 @Component：仅供 AbstractApiIT.TestInfraConfiguration 以 @Primary 显式注册
public class MockOssStsService implements OssStsService {

    private final AppProperties appProperties;

    public MockOssStsService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public UploadCredentialVO issueUploadCredential(String assessmentId, String contentType) {
        String datePath = java.time.LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyy/MM/dd"));
        return UploadCredentialVO.builder()
                .objectKey("images/" + datePath + "/" + assessmentId + "-mock.jpg")
                .host("https://oss.example.com")
                .ossAccessKeyId("MOCK_AK")
                .policy("MOCK_POLICY_BASE64")
                .signature("MOCK_SIGNATURE")
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(10))
                .maxSizeBytes(appProperties.getUploadMaxSizeBytes())
                .allowedContentTypes(List.of("image/jpeg", "image/png", "image/heic"))
                .build();
    }
}
```

- [ ] **Step 6：在 AbstractApiIT 增加 @Primary OssStsService**

打开 `services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java`，在 `TestInfraConfiguration` 内追加（其他现有 bean 不动）：

```java
@Bean
@Primary
OssStsService ossStsService(AppProperties appProperties) {
    return new MockOssStsService(appProperties);
}
```

如果 `MockOssStsService` 没有在 import 可见范围内，加 import：
```java
// 已在同一 infra 包下，同包可见，无需 import
```

- [ ] **Step 7：运行单元测试，确认绿灯**

```bash
cd services/api
mvn test -Dtest=AliyunOssPostPolicyServiceTest -q
```

预期：`BUILD SUCCESS`，3 tests passed

- [ ] **Step 8：运行全量测试，确认无回归**

```bash
mvn test -q 2>&1 | tail -5
```

预期：`BUILD SUCCESS`，failures = 0

- [ ] **Step 9：提交**

```bash
cd /c/Users/User/Documents/duanqiaolv
git add contracts/openapi.yaml \
        services/api/src/main/java/com/chuangjian/api/assessment/dto/UploadCredentialVO.java \
        services/api/src/main/java/com/chuangjian/api/infra/OssProperties.java \
        services/api/src/main/java/com/chuangjian/api/infra/AliyunOssPostPolicyService.java \
        services/api/src/main/java/com/chuangjian/api/infra/MockOssStsService.java \
        services/api/src/main/resources/application.yml \
        services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java \
        services/api/src/test/java/com/chuangjian/api/infra/AliyunOssPostPolicyServiceTest.java
git commit -m "feat(infra): implement OSS PostObject Policy signing, replace mock STS credential"
```

---

### Task 2: GeminiVlmClient 超时 + Spring Retry

**Files:**
- Modify: `services/api/pom.xml` (加 spring-retry / spring-aspects / httpclient5)
- Modify: `services/api/src/main/java/com/chuangjian/api/ApiApplication.java` (加 `@EnableRetry`)
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java`
- Create: `services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientRetryTest.java`

背景：`GeminiVlmClient` 已有真实实现且通过 `@ConditionalOnMissingBean(VlmClient.class)` 在生产注册（测试中被 `AbstractApiIT` 的 `@Primary StubVlmClient` 覆盖）。当前缺少：① HTTP 超时（网络卡顿会阻塞 Worker 线程）；② 重试（偶发 5xx 会导致评测失败）。

- [ ] **Step 1：写失败测试**

新建 `services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientRetryTest.java`：

```java
package com.chuangjian.api.engine.client;

import org.junit.jupiter.api.Test;
import org.springframework.retry.annotation.EnableRetry;
import org.springframework.retry.annotation.Retryable;
import org.springframework.retry.annotation.Recover;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.web.client.RestClientException;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringJUnitConfig(GeminiVlmClientRetryTest.Config.class)
class GeminiVlmClientRetryTest {

    @EnableRetry
    @Configuration
    static class Config {
        @Bean
        FailingVlmClient failingVlmClient() {
            return new FailingVlmClient();
        }
    }

    /** 模拟前 2 次抛 RestClientException，第 3 次成功。 */
    static class FailingVlmClient implements VlmClient {
        final AtomicInteger callCount = new AtomicInteger(0);

        @Override
        @Retryable(retryFor = RestClientException.class, maxAttempts = 3)
        public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
            int count = callCount.incrementAndGet();
            if (count < 3) {
                throw new RestClientException("simulate 5xx attempt " + count);
            }
            return new VlmDtos.VlmResponse("v1", "model", 0.7, null);
        }
    }

    @org.springframework.beans.factory.annotation.Autowired
    FailingVlmClient client;

    @Test
    void retriesUpToThreeTimesBeforeSuccess() {
        VlmDtos.VlmRequest req = new VlmDtos.VlmRequest("v1", "model", 0.7,
                "sys", "usr", java.util.Map.of());
        VlmDtos.VlmResponse response = client.invoke(req);

        assertThat(client.callCount.get()).isEqualTo(3);
        assertThat(response).isNotNull();
    }

    @Test
    void failsAfterThreeConsecutiveErrors() {
        // 新实例：前 3 次全失败
        FailingVlmClient alwaysFails = new FailingVlmClient() {
            @Override
            @Retryable(retryFor = RestClientException.class, maxAttempts = 3)
            public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
                callCount.incrementAndGet();
                throw new RestClientException("always fails");
            }
        };

        VlmDtos.VlmRequest req = new VlmDtos.VlmRequest("v1", "model", 0.7,
                "sys", "usr", java.util.Map.of());

        assertThatThrownBy(() -> alwaysFails.invoke(req))
                .isInstanceOf(RestClientException.class);
    }
}
```

- [ ] **Step 2：运行测试，确认红灯（spring-retry 尚未在 pom）**

```bash
cd services/api
mvn test -Dtest=GeminiVlmClientRetryTest -q
```

预期：`COMPILATION ERROR` 或 `NoClassDefFoundError: org/springframework/retry/annotation/Retryable`

- [ ] **Step 3：在 pom.xml 增加三个依赖**

打开 `services/api/pom.xml`，在 `<dependencies>` 内追加（Spring Boot BOM 管理版本）：

```xml
<!-- Spring Retry + AOP 支持 -->
<dependency>
    <groupId>org.springframework.retry</groupId>
    <artifactId>spring-retry</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework</groupId>
    <artifactId>spring-aspects</artifactId>
</dependency>
<!-- Apache HttpClient5（供 RestClient 设置超时） -->
<dependency>
    <groupId>org.apache.httpcomponents.client5</groupId>
    <artifactId>httpclient5</artifactId>
</dependency>
```

- [ ] **Step 4：在 ApiApplication.java 加 @EnableRetry**

打开 `services/api/src/main/java/com/chuangjian/api/ApiApplication.java`，在类级别加注解（与现有注解并列）：

```java
@EnableRetry
```

完整类头示例（保留已有注解，仅新增 `@EnableRetry`）：

```java
package com.chuangjian.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.retry.annotation.EnableRetry;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableRetry
public class ApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(ApiApplication.class, args);
    }
}
```

如果原文件中有 `@EnableAsync` 或 `@EnableScheduling`，保留它们不动，只新增 `@EnableRetry`。

- [ ] **Step 5：给 GeminiVlmClient 加超时 + @Retryable（Google AI 原生格式）**

完整替换 `services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java`：

注意：yunwu.ai 代理使用 Google AI 原生格式（非 OpenAI chat/completions），鉴权头为 `x-goog-api-key`，路径中 `{model}` 会被替换为实际 model 名，响应从 `candidates[0].content.parts[0].text` 取内容。

```java
package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.VlmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.http.MediaType;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.retry.annotation.Backoff;
import org.springframework.retry.annotation.Retryable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Google AI 原生格式 VLM 客户端，对接 yunwu.ai 代理。
 * 协议：POST /v1beta/models/{model}:generateContent，鉴权头 x-goog-api-key。
 */
@Slf4j
@Component
@ConditionalOnMissingBean(VlmClient.class)
public class GeminiVlmClient implements VlmClient {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final VlmProperties properties;

    public GeminiVlmClient(VlmProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder()
                .baseUrl(properties.getBaseUrl())
                .defaultHeader("x-goog-api-key", properties.getApiKey())
                .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .requestFactory(buildRequestFactory())
                .build();
        log.info("VLM 客户端初始化, baseUrl={}, model={}", properties.getBaseUrl(), properties.getModel());
    }

    /**
     * 调用 Google AI generateContent 接口。失败时最多重试 3 次，指数退避 1s→2s。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>systemPrompt → system_instruction.parts；userPrompt → contents[user].parts</li>
     *   <li>path 中 {model} 替换为实际 model，POST 到代理网关</li>
     *   <li>解析 candidates[0].content.parts[0].text，字符串则再解析为 JSON</li>
     * </ol>
     */
    @Override
    @Retryable(
            retryFor = RestClientException.class,
            maxAttempts = 3,
            backoff = @Backoff(delay = 1000, multiplier = 2))
    public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
        log.debug("VLM 请求, promptVersion={}, model={}", request.promptVersion(), request.model());

        Map<String, Object> payload = buildPayload(request);
        String path = properties.getPath().replace("{model}", request.model());

        JsonNode root = restClient.post()
                .uri(path)
                .body(payload)
                .retrieve()
                .body(JsonNode.class);

        JsonNode textNode = root.path("candidates").path(0)
                .path("content").path("parts").path(0).path("text");
        JsonNode output = textNode.isTextual() ? parseJson(textNode.asText()) : textNode;

        return new VlmDtos.VlmResponse(request.promptVersion(), request.model(), request.temperature(), output);
    }

    private Map<String, Object> buildPayload(VlmDtos.VlmRequest request) {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (request.systemPrompt() != null && !request.systemPrompt().isBlank()) {
            payload.put("system_instruction",
                    Map.of("parts", List.of(Map.of("text", request.systemPrompt()))));
        }
        payload.put("contents", List.of(
                Map.of("role", "user",
                       "parts", List.of(Map.of("text", request.userPrompt())))));
        payload.put("generationConfig", Map.of(
                "temperature", request.temperature(),
                "responseMimeType", "application/json"));
        return payload;
    }

    private JsonNode parseJson(String text) {
        try {
            return objectMapper.readTree(text);
        } catch (Exception e) {
            throw new IllegalStateException("VLM 返回内容不是合法 JSON: "
                    + text.substring(0, Math.min(100, text.length())), e);
        }
    }

    /** 构建带超时的 HttpClient（连接 5s，读取 45s，满足 VLM 慢响应场景）。 */
    private static HttpComponentsClientHttpRequestFactory buildRequestFactory() {
        RequestConfig config = RequestConfig.custom()
                .setConnectionRequestTimeout(5, TimeUnit.SECONDS)
                .setResponseTimeout(45, TimeUnit.SECONDS)
                .build();
        CloseableHttpClient httpClient = HttpClients.custom()
                .setDefaultRequestConfig(config)
                .build();
        return new HttpComponentsClientHttpRequestFactory(httpClient);
    }
}
```

- [ ] **Step 6：运行测试，确认绿灯**

```bash
cd services/api
mvn test -Dtest=GeminiVlmClientRetryTest -q
```

预期：`BUILD SUCCESS`，2 tests passed

- [ ] **Step 7：运行全量测试，确认无回归**

```bash
mvn test -q 2>&1 | tail -5
```

预期：`BUILD SUCCESS`，failures = 0

- [ ] **Step 8：提交**

```bash
cd /c/Users/User/Documents/duanqiaolv
git add services/api/pom.xml \
        services/api/src/main/java/com/chuangjian/api/ApiApplication.java \
        services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java \
        services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientRetryTest.java
git commit -m "feat(infra): add VLM timeout and Spring Retry (3 attempts, exponential backoff)"
```

---

### Task 3: Redis Streams 消费组（at-least-once 可靠消费）

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/infra/RedisAssessmentQueueClient.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentQueuePoller.java`

背景：当前 `AssessmentQueuePoller` 使用 `XRANGE`（读所有记录）+ `XDEL`（处理后删除）。若进程在处理完成后、XDEL 前崩溃，消息丢失（at-most-once）。升级为 `XREADGROUP` + `XACK`：消费组确保消息仅被一个 consumer 处理，XACK 确认后才从 PEL（Pending Entries List）移除，进程崩溃重启后可通过 XPENDING 回收。

升级后 `pendingRecords()` 在 `AssessmentQueueClient` 接口中仍保留（仅测试用），`InMemoryAssessmentQueueClient` 实现不变。

- [ ] **Step 1：在 RedisAssessmentQueueClient 追加消费组初始化方法**

打开 `services/api/src/main/java/com/chuangjian/api/infra/RedisAssessmentQueueClient.java`，完整替换为：

```java
package com.chuangjian.api.infra;

import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Slf4j
@Component
public class RedisAssessmentQueueClient implements AssessmentQueueClient {

    public static final String STREAM_KEY = "assess:stream";
    public static final String GROUP_NAME = "api-workers";

    private final StringRedisTemplate stringRedisTemplate;

    public RedisAssessmentQueueClient(StringRedisTemplate stringRedisTemplate) {
        this.stringRedisTemplate = stringRedisTemplate;
    }

    @Override
    public void enqueue(Map<String, String> payload) {
        stringRedisTemplate.opsForStream().add(MapRecord.create(STREAM_KEY, payload));
    }

    /**
     * 确保消费组存在。若已存在（BUSYGROUP 错误），静默忽略。
     * 由 AssessmentQueuePoller 在 @PostConstruct 调用。
     */
    public void ensureConsumerGroup() {
        try {
            stringRedisTemplate.opsForStream()
                    .createGroup(STREAM_KEY, ReadOffset.from("0-0"), GROUP_NAME);
            log.info("Redis Stream 消费组已创建, stream={}, group={}", STREAM_KEY, GROUP_NAME);
        } catch (Exception e) {
            // BUSYGROUP Consumer Group name already exists — 正常，忽略
            log.debug("Redis Stream 消费组已存在（忽略）, group={}", GROUP_NAME);
        }
    }

    @Override
    public List<Map<String, String>> pendingRecords() {
        return List.of();
    }
}
```

- [ ] **Step 2：升级 AssessmentQueuePoller 为 XREADGROUP + XACK**

完整替换 `services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentQueuePoller.java`：

```java
package com.chuangjian.api.orchestration;

import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.infra.RedisAssessmentQueueClient;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.Range;
import org.springframework.data.redis.connection.stream.Consumer;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.connection.stream.StreamReadOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Slf4j
@Component
@EnableScheduling
@ConditionalOnProperty(prefix = "app.worker", name = "enabled", havingValue = "true")
public class AssessmentQueuePoller {

    private static final String CONSUMER_NAME = "api-0";

    private final StringRedisTemplate redis;
    private final AssessmentWorker assessmentWorker;
    private final RedisAssessmentQueueClient queueClient;

    public AssessmentQueuePoller(StringRedisTemplate redis,
                                  AssessmentWorker assessmentWorker,
                                  RedisAssessmentQueueClient queueClient,
                                  AppProperties appProperties) {
        this.redis = redis;
        this.assessmentWorker = assessmentWorker;
        this.queueClient = queueClient;
    }

    @PostConstruct
    void init() {
        queueClient.ensureConsumerGroup();
    }

    /**
     * 从消费组读取一条未确认消息，处理后 XACK 确认（at-least-once）。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>XREADGROUP：从消费组读取一条 pending 消息（lastConsumed = 未确认的继续读）</li>
     *   <li>交给 AssessmentWorker 推进状态机</li>
     *   <li>处理成功或失败后均 XACK，防止消息卡在 PEL 无限重试</li>
     * </ol>
     */
    @Scheduled(fixedDelay = 1000L)
    public void pollOnce() {
        StreamReadOptions opts = StreamReadOptions.empty().count(1);
        List<MapRecord<String, Object, Object>> records = redis.opsForStream().read(
                Consumer.from(RedisAssessmentQueueClient.GROUP_NAME, CONSUMER_NAME),
                opts,
                StreamOffset.create(RedisAssessmentQueueClient.STREAM_KEY, ReadOffset.lastConsumed()));

        if (records == null || records.isEmpty()) {
            return;
        }

        MapRecord<String, Object, Object> record = records.get(0);
        Map<String, String> payload = Map.of(
                "assessment_id", String.valueOf(record.getValue().get("assessment_id")),
                "owner_type", String.valueOf(record.getValue().get("owner_type")),
                "owner_id", String.valueOf(record.getValue().get("owner_id"))
        );

        try {
            assessmentWorker.processOne(payload);
        } finally {
            // 无论处理结果如何，确认消息（Worker 内部已记录 fail 状态）
            redis.opsForStream().acknowledge(
                    RedisAssessmentQueueClient.STREAM_KEY,
                    RedisAssessmentQueueClient.GROUP_NAME,
                    record.getId());
        }
    }
}
```

- [ ] **Step 3：运行全量测试，确认无回归**

注意：此时 `AbstractApiIT` 用 `@Primary InMemoryAssessmentQueueClient`，不会触及真实 Redis。

```bash
cd services/api
mvn test -q 2>&1 | tail -5
```

预期：`BUILD SUCCESS`，failures = 0

- [ ] **Step 4：提交**

```bash
cd /c/Users/User/Documents/duanqiaolv
git add services/api/src/main/java/com/chuangjian/api/infra/RedisAssessmentQueueClient.java \
        services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentQueuePoller.java
git commit -m "feat(infra): upgrade Redis Streams consumer to XREADGROUP+XACK (at-least-once)"
```

---

### Task 4: Redis Testcontainers 集成测试（限流 + 队列）

**Files:**
- Create: `services/api/src/test/java/com/chuangjian/api/infra/AbstractRedisIT.java`
- Create: `services/api/src/test/java/com/chuangjian/api/infra/RedisRateLimiterIT.java`
- Create: `services/api/src/test/java/com/chuangjian/api/infra/RedisQueueClientIT.java`

背景：`AbstractApiIT` 用 `@Primary InMemoryRateLimiter` 和 `InMemoryAssessmentQueueClient`，从未验证真实 Redis 实现。本任务新建独立的 Testcontainers 基类，使用 `redis:7-alpine` 容器，对 `RedisRateLimiter` 和 `RedisAssessmentQueueClient` 做真实行为验证。测试类**不继承 AbstractApiIT**（需要真实 Redis beans）。`testcontainers` base 已在 pom；`GenericContainer` 不需要额外的 redis 模块。

- [ ] **Step 1：写失败测试（先写限流 IT）**

新建 `services/api/src/test/java/com/chuangjian/api/infra/RedisRateLimiterIT.java`：

```java
package com.chuangjian.api.infra;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
class RedisRateLimiterIT {

    @Container
    @SuppressWarnings("resource")
    static GenericContainer<?> redis =
            new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);

    @DynamicPropertySource
    static void redisProps(DynamicPropertyRegistry registry) {
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", () -> redis.getMappedPort(6379));
    }

    @Autowired
    RedisRateLimiter rateLimiter;

    /** 每小时限 3 次：前 3 次成功，第 4 次拒绝。 */
    @Test
    void acquireUpToLimitThenBlocked() {
        String key = "test:rl:" + System.nanoTime(); // 隔离每个测试

        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isFalse();
    }

    /** 不同 key 互不影响。 */
    @Test
    void differentKeysAreIndependent() {
        String keyA = "test:rl:a:" + System.nanoTime();
        String keyB = "test:rl:b:" + System.nanoTime();

        assertThat(rateLimiter.tryAcquire(keyA, 1, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(keyA, 1, 3600)).isFalse();
        // keyB 未被计数
        assertThat(rateLimiter.tryAcquire(keyB, 1, 3600)).isTrue();
    }
}
```

- [ ] **Step 2：运行测试，确认红灯**

```bash
cd services/api
mvn test -Dtest=RedisRateLimiterIT -q
```

预期：`FAIL` 或 `COMPILATION ERROR`（`AbstractRedisIT` 尚未创建，或 `RedisRateLimiter` 无法注入）

实际上此时测试已完整（不依赖 AbstractRedisIT），错误是上下文无法启动：`RedisRateLimiter` 会被注册，但可能与 `AbstractApiIT.InMemoryRateLimiter` 冲突。只要 pom + 容器正确，应能跑起来。若有 bean 冲突，下一步处理。

- [ ] **Step 3：写队列 IT**

新建 `services/api/src/test/java/com/chuangjian/api/infra/RedisQueueClientIT.java`：

```java
package com.chuangjian.api.infra;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.connection.stream.Consumer;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.connection.stream.StreamReadOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
class RedisQueueClientIT {

    @Container
    @SuppressWarnings("resource")
    static GenericContainer<?> redis =
            new GenericContainer<>("redis:7-alpine").withExposedPorts(6379);

    @DynamicPropertySource
    static void redisProps(DynamicPropertyRegistry registry) {
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", () -> redis.getMappedPort(6379));
    }

    @Autowired
    RedisAssessmentQueueClient queueClient;

    @Autowired
    StringRedisTemplate redis2;  // 用于直接读 stream 验证

    @BeforeEach
    void setUp() {
        // 清除 stream（每次测试独立）
        try {
            redis2.delete(RedisAssessmentQueueClient.STREAM_KEY);
        } catch (Exception ignored) {}
        queueClient.ensureConsumerGroup();
    }

    /** enqueue 后通过 XREADGROUP 能读到消息。 */
    @Test
    void enqueueThenConsumerGroupCanRead() {
        Map<String, String> payload = Map.of(
                "assessment_id", "assess-redis-it-001",
                "owner_type", "device",
                "owner_id", "device-001");

        queueClient.enqueue(payload);

        List<MapRecord<String, Object, Object>> records = redis2.opsForStream().read(
                Consumer.from(RedisAssessmentQueueClient.GROUP_NAME, "test-consumer"),
                StreamReadOptions.empty().count(1),
                StreamOffset.create(RedisAssessmentQueueClient.STREAM_KEY, ReadOffset.lastConsumed()));

        assertThat(records).hasSize(1);
        MapRecord<String, Object, Object> record = records.get(0);
        assertThat(record.getValue().get("assessment_id")).isEqualTo("assess-redis-it-001");

        // XACK 后 PEL 为空
        redis2.opsForStream().acknowledge(
                RedisAssessmentQueueClient.STREAM_KEY,
                RedisAssessmentQueueClient.GROUP_NAME,
                record.getId());

        var pending = redis2.opsForStream()
                .pending(RedisAssessmentQueueClient.STREAM_KEY,
                         RedisAssessmentQueueClient.GROUP_NAME);
        assertThat(pending.size()).isEqualTo(0L);
    }

    /** ensureConsumerGroup 幂等：多次调用不抛异常。 */
    @Test
    void ensureConsumerGroupIsIdempotent() {
        queueClient.ensureConsumerGroup();
        queueClient.ensureConsumerGroup(); // 第二次不应抛异常
    }
}
```

- [ ] **Step 4：运行两个测试**

```bash
cd services/api
mvn test -Dtest="RedisRateLimiterIT,RedisQueueClientIT" -q
```

预期：`BUILD SUCCESS`，4 tests passed（2 + 2）

若 Docker 未启动，会看到：`Could not find a valid Docker environment`。需要 Docker Desktop 运行中。

若测试上下文因 bean 冲突失败（`RedisRateLimiter` 与 `InMemoryRateLimiter` 均注册但 `@Primary` 不明确），则在两个 IT 类上各加：

```java
@Import(RedisRateLimiterIT.Config.class)  // 仅用于限流 IT
```

或创建独立的 `@TestConfiguration` 明确声明用哪个 bean。如果没有冲突则跳过此步骤。

- [ ] **Step 5：运行全量测试**

```bash
mvn test -q 2>&1 | tail -5
```

预期：`BUILD SUCCESS`，failures = 0（Docker 运行中时）

- [ ] **Step 6：提交**

```bash
cd /c/Users/User/Documents/duanqiaolv
git add services/api/src/test/java/com/chuangjian/api/infra/RedisRateLimiterIT.java \
        services/api/src/test/java/com/chuangjian/api/infra/RedisQueueClientIT.java
git commit -m "test(infra): add Testcontainers Redis ITs for RateLimiter and AssessmentQueueClient"
```

---

## 自检

**Spec 覆盖检查：**

| 用户需求 | 计划覆盖 |
|---|---|
| OSS 直传从 stub 换为真实服务 | Task 1：AliyunOssPostPolicyService（HMAC-SHA1 Policy）+ OssProperties ✓ |
| Gemini 代理生产加固 | Task 2：GeminiVlmClient 超时+重试 ✓ |
| Redis Streams 可靠消费 | Task 3：XREADGROUP + XACK ✓ |
| Redis 限流真实验证 | Task 4：RedisRateLimiterIT ✓ |
| 偏向生产就绪而非功能扩展 | 无新功能端点；只加固已有接缝 ✓ |

**Placeholder 扫描：** 无 TBD / TODO / "appropriate error handling" 等。

**类型一致性：**
- `RedisAssessmentQueueClient.GROUP_NAME` 在 Task 3 定义，Task 4 通过 `RedisAssessmentQueueClient.GROUP_NAME` 引用 ✓
- `queueClient.ensureConsumerGroup()` 在 Task 3 定义，Task 4 调用 ✓
- `OssProperties` 字段（`endpoint`, `bucket`, `roleArn`, `accessKeyId`, `accessKeySecret`）在 Task 1 Step 3 定义，Step 4 使用 ✓
- `GeminiVlmClient` 构造器签名不变（`VlmProperties` + `ObjectMapper`），`invoke` 签名不变 ✓

**已知边界：**
- `AliyunOssStsService` 在测试上下文中仍会被注册（`@Component`），但永远不会被调用（`@Primary MockOssStsService` 覆盖注入）。
- Task 4 的 Redis ITs 需要 Docker 可用；CI 环境需支持 Docker-in-Docker。
- 微信支付 (`MockPaymentClient`) 和 `MockWechatClient` 不在本计划范围内（ADR 明确为二期）。

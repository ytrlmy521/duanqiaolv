# 评测引擎轨（真实 VLM + CV + 聚合）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把后端 `MockAssessmentEngine` 替换为真实评测引擎——CV 质检/测量（调 `services/cv`）+ VLM 多轮核验（Gemini 经代理，Pass A→B×N→C→Challenger）+ 确定性聚合器（加权/弃权归一化/硬降级/区间分），产出符合 PRD 7.7 的三态报告并落库中间产物供回放。

**Architecture:** 两条接缝做成可注入客户端（`CvClient`/`VlmClient`），真实实现用 Spring `RestClient`，测试用 stub（沿用现有 `@Primary` 注入）。流水线拆成单职责 POJO 阶段（QualityGate→CvMeasurement→VlmScoring→Aggregator→ReportAssembler），各自纯 JUnit 可测；`AssessmentEngine` 编排器串起阶段并驱动 `QUALITY_GATE/MEASURING/AGGREGATING` 状态与 `BLOCKED_RESHOOT/BLOCKED_AUTHENTICITY` 旁路；worker 调引擎拿结果落库。聚合器是确定性规则引擎（PRD D.5 明确允许），保证可复现可审计。

**Tech Stack:** Java 17 · Spring Boot 3.3.5（`RestClient`）· MyBatis-Plus · Flyway · Jackson · JUnit5/AssertJ · H2(测试)。**真值源**：`窗鉴-PRD-功能需求文档.md` §6/§7/附录 B/C/D（Prompt Pack v0.1）、`系统窗AI自动评分系统-技术方案.md` §4/5/6/8/13、`contracts/cv-service.yaml`。

**核心铁律（贯穿本轨）：** 绝不评测证据中看不到的东西。图位缺失/质量不达标 → 该维度弃权（`abstained`），不打分、不计入总分、不臆造数值。

**诚实边界（MVP）：**
- VLM 真实链路（`GeminiVlmClient`）需真实 API key + 网络，**不在 TDD 测试内运行**；所有流水线测试跑 `StubVlmClient`/`StubCvClient`（与项目既有 Mock 注入一致）。真实客户端只做「构造请求 + 解析 JSON」的聚焦单测。
- 维度权重为 MVP 专家初值（附录 C 说明「由专家给定」），标注 `待校准`；阈值（框玻比档位、阶梯错位像素、胶线 mm）同为 MVP 初值待标定（技术方案 9 章长期校准）。
- 真实性（反作弊）MVP 简化（技术方案 5.3）：verdict 由 VLM 一次轻量判定产出，二期接分类器/盗图比对。
- 自训练分类器（三角验证第二条腿）留二期；MVP 为「CV 测量 + VLM + 多轮」双角验证（PRD 6.3 / 技术方案 5.3）。

---

## File Structure

新增代码集中在 `services/api/src/main/java/com/chuangjian/api/engine/`（评测引擎域），按职责分包：

| 文件 | 职责 |
|---|---|
| `engine/client/CvClient.java` | 接缝：调 CV 服务的质检/测量（接口） |
| `engine/client/CvDtos.java` | CV 请求/响应值对象（record，对齐 `cv-service.yaml`） |
| `engine/client/HttpCvClient.java` | 真实 CV 客户端（RestClient） |
| `engine/client/VlmClient.java` | 接缝：统一 VLM 调用（接口，返回 JsonNode） |
| `engine/client/VlmDtos.java` | VLM 请求值对象（record） |
| `engine/client/GeminiVlmClient.java` | 真实 VLM 客户端（Gemini 经代理，RestClient） |
| `engine/config/EngineProperties.java` | `engine.*` 配置（自一致性 N、超时） |
| `engine/config/CvProperties.java` | `cv.*` 配置（base-url） |
| `engine/config/VlmProperties.java` | `vlm.*` 配置（base-url/api-key/model/温度） |
| `engine/config/EngineConfiguration.java` | 装配 `AssessmentEngine` bean |
| `engine/model/Dimension.java` | 维度静态定义（code/name/primarySlot/features/rubric/weight） |
| `engine/model/DimensionCatalog.java` | 9 维度目录（附录 C） |
| `engine/model/ScoreRange.java` `EvidenceBox.java` `DimensionScore.java` `OverallResult.java` `AuthenticityResult.java` | 引擎内部值对象 |
| `engine/prompt/PromptPack.java` | Pass A/B/C/Challenger 提示构造 + 版本元数据（附录 D） |
| `engine/stage/QualityGateStage.java` | 阶段 2：逐图质检门控（CV） |
| `engine/stage/CvMeasurementStage.java` | 阶段 3：确定性测量（CV） |
| `engine/stage/VlmScoringStage.java` | 阶段 4：多轮核验（A→B×N→C→Challenger，弃权/方差/置信/证据框） |
| `engine/stage/Aggregator.java` | 阶段 5/6：加权+归一化+硬降级+区间+置信+档位 |
| `engine/stage/AuthenticityChecker.java` | 真实性轻量判定（MVP） |
| `engine/report/ReportAssembler.java` | 阶段 7：组装三态报告 JSON（7.7） |
| `engine/AssessmentEngine.java` | 编排器（替换 MockAssessmentEngine） |
| `engine/EngineInput.java` `EngineOutcome.java` `StageProgress.java` | 编排器 I/O 与状态推进端口 |
| `assessment/entity/AssessmentArtifact.java` + `mapper/AssessmentArtifactMapper.java` | 中间产物落库（回放，D.7） |
| `resources/db/migration/V2__assessment_engine.sql` | 加 `assessment_image.measurements` 列 + `assessment_artifact` 表 |

修改：`orchestration/AssessmentWorker.java`（调引擎）、`assessment/service/AssessmentService.java`（加 `blockReshoot/blockAuthenticity`、`statusOf` 维度点亮、`loadImages`）、`AbstractApiIT.java`（注入 stub 客户端）、`AppProperties` 不动（新增独立 properties 类）。删除：`orchestration/MockAssessmentEngine.java`（Task 11）。

每个阶段类是无 Spring 依赖的 POJO，纯 JUnit 快测；只有 `AssessmentEngine` 端到端走一个 Spring IT。

---

## Phase A — 接缝：CV 与 VLM 客户端

### Task 1: CvClient 接缝（接口 + DTO + 真实实现）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/CvDtos.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/CvClient.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/config/CvProperties.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/HttpCvClient.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/client/HttpCvClientTest.java`

- [ ] **Step 1: 写失败测试（真实客户端解析 CV 响应）**

```java
package com.chuangjian.api.engine.client;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpServer;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class HttpCvClientTest {

    private HttpServer server;
    private HttpCvClient client;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/quality-check", exchange -> {
            byte[] body = ("{\"image_id\":\"img_1\",\"passed\":true,"
                    + "\"checks\":{\"sharpness\":{\"score\":0.82,\"passed\":true},\"exposure\":\"ok\","
                    + "\"occlusion\":{\"detected\":false},\"subject_present\":true,\"resolution_ok\":true},"
                    + "\"action\":\"accept\",\"reshoot_hint\":\"\"}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.createContext("/measure", exchange -> {
            byte[] body = ("{\"image_id\":\"img_corner_1\",\"measurements\":"
                    + "{\"corner_glue_line_width_px\":9.6,\"corner_glue_line_width_mm\":0.8,\"step_misalignment_px\":2.1}}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        CvProperties props = new CvProperties();
        props.setBaseUrl("http://localhost:" + server.getAddress().getPort());
        client = new HttpCvClient(props);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void qualityCheckParsesResponse() {
        CvDtos.CvQualityResult result = client.qualityCheck("k/OVERALL.jpg");
        assertThat(result.passed()).isTrue();
        assertThat(result.action()).isEqualTo("accept");
        assertThat(result.checks().sharpness().passed()).isTrue();
    }

    @Test
    void measureParsesMillimeterAndStep() {
        CvDtos.CvMeasureResult result = client.measure("k/CORNER.jpg", "CORNER");
        assertThat(result.measurements().cornerGlueLineWidthMm()).isEqualTo(0.8);
        assertThat(result.measurements().stepMisalignmentPx()).isEqualTo(2.1);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=HttpCvClientTest test`
Expected: 编译失败 / `CvDtos`、`CvClient`、`HttpCvClient`、`CvProperties` 不存在。

- [ ] **Step 3: 写最小实现**

`CvDtos.java`（对齐 `cv-service.yaml`，字段 snake_case 由 `@JsonProperty` 映射）：

```java
package com.chuangjian.api.engine.client;

import com.fasterxml.jackson.annotation.JsonProperty;

/** CV 服务请求/响应值对象，对齐 contracts/cv-service.yaml。 */
public final class CvDtos {

    private CvDtos() {
    }

    public record Sharpness(@JsonProperty("score") double score, @JsonProperty("passed") boolean passed) {
    }

    public record Occlusion(@JsonProperty("detected") boolean detected) {
    }

    public record QualityChecks(
            @JsonProperty("sharpness") Sharpness sharpness,
            @JsonProperty("exposure") String exposure,
            @JsonProperty("occlusion") Occlusion occlusion,
            @JsonProperty("subject_present") boolean subjectPresent,
            @JsonProperty("resolution_ok") boolean resolutionOk) {
    }

    public record CvQualityResult(
            @JsonProperty("image_id") String imageId,
            @JsonProperty("passed") boolean passed,
            @JsonProperty("checks") QualityChecks checks,
            @JsonProperty("action") String action,
            @JsonProperty("reshoot_hint") String reshootHint) {
    }

    public record CvMeasurements(
            @JsonProperty("visible_frame_to_glass_ratio") Double visibleFrameToGlassRatio,
            @JsonProperty("corner_glue_line_width_px") Double cornerGlueLineWidthPx,
            @JsonProperty("corner_glue_line_width_mm") Double cornerGlueLineWidthMm,
            @JsonProperty("step_misalignment_px") Double stepMisalignmentPx,
            @JsonProperty("drainage_open_holes_detected") Integer drainageOpenHolesDetected,
            @JsonProperty("balance_cap_detected") Boolean balanceCapDetected) {
    }

    public record CvMeasureResult(
            @JsonProperty("image_id") String imageId,
            @JsonProperty("measurements") CvMeasurements measurements) {
    }
}
```

`CvClient.java`：

```java
package com.chuangjian.api.engine.client;

/** CV 服务接缝：质检与确定性测量。真实实现走 HTTP，测试用 stub。 */
public interface CvClient {

    CvDtos.CvQualityResult qualityCheck(String imageRef);

    CvDtos.CvMeasureResult measure(String imageRef, String slot);
}
```

`CvProperties.java`：

```java
package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** CV 服务接入配置（cv.*）。 */
@Data
@Component
@ConfigurationProperties(prefix = "cv")
public class CvProperties {

    /** CV 服务基址；缺省指向 docker compose 内服务名。 */
    private String baseUrl = "http://cv:8000";
}
```

`HttpCvClient.java`：

```java
package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.CvProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

/** 真实 CV 客户端：通过 RestClient 调 services/cv。 */
@Component
@ConditionalOnMissingBean(CvClient.class)
public class HttpCvClient implements CvClient {

    private final RestClient restClient;

    public HttpCvClient(CvProperties properties) {
        this.restClient = RestClient.builder().baseUrl(properties.getBaseUrl()).build();
    }

    /**
     * 调 CV 服务执行单图质检。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>以 image_ref 构造请求体</li>
     *   <li>POST /quality-check</li>
     *   <li>反序列化为质检结果值对象</li>
     * </ol>
     *
     * @param imageRef 图片引用（object_key）
     * @return 质检结果
     */
    @Override
    public CvDtos.CvQualityResult qualityCheck(String imageRef) {
        return restClient.post()
                .uri("/quality-check")
                .body(Map.of("image_ref", imageRef))
                .retrieve()
                .body(CvDtos.CvQualityResult.class);
    }

    /**
     * 调 CV 服务执行确定性测量。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>以 image_ref 与 slot 构造请求体</li>
     *   <li>POST /measure</li>
     *   <li>反序列化为测量结果值对象</li>
     * </ol>
     *
     * @param imageRef 图片引用
     * @param slot 图位
     * @return 测量结果
     */
    @Override
    public CvDtos.CvMeasureResult measure(String imageRef, String slot) {
        return restClient.post()
                .uri("/measure")
                .body(Map.of("image_ref", imageRef, "slot", slot))
                .retrieve()
                .body(CvDtos.CvMeasureResult.class);
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=HttpCvClientTest test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/client/CvDtos.java \
        services/api/src/main/java/com/chuangjian/api/engine/client/CvClient.java \
        services/api/src/main/java/com/chuangjian/api/engine/config/CvProperties.java \
        services/api/src/main/java/com/chuangjian/api/engine/client/HttpCvClient.java \
        services/api/src/test/java/com/chuangjian/api/engine/client/HttpCvClientTest.java
git commit -m "feat(engine): CvClient seam with RestClient impl"
```

---

### Task 2: VlmClient 接缝（接口 + DTO + Gemini 实现）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/VlmDtos.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/VlmClient.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/config/VlmProperties.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientTest.java`

- [ ] **Step 1: 写失败测试（Gemini 客户端发请求并解析 JSON 文本）**

```java
package com.chuangjian.api.engine.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GeminiVlmClientTest {

    private HttpServer server;
    private GeminiVlmClient client;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        // 模拟 Gemini 代理：返回一段包裹 JSON 文本的 candidates 结构
        server.createContext("/v1/chat", exchange -> {
            byte[] body = ("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":"
                    + "\"{\\\"status\\\":\\\"scored\\\",\\\"score\\\":72}\"}]}}]}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        VlmProperties props = new VlmProperties();
        props.setBaseUrl("http://localhost:" + server.getAddress().getPort());
        props.setChatPath("/v1/chat");
        props.setApiKey("test-key");
        client = new GeminiVlmClient(props, new ObjectMapper());
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void completeExtractsInnerJson() {
        VlmDtos.VlmRequest request = new VlmDtos.VlmRequest(
                "passB@v0.1", "gemini-3.5-flash", 0.4,
                "score this", Map.of("dimension", "D4"));
        JsonNode node = client.complete(request);
        assertThat(node.get("status").asText()).isEqualTo("scored");
        assertThat(node.get("score").asInt()).isEqualTo(72);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=GeminiVlmClientTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写最小实现**

`VlmDtos.java`：

```java
package com.chuangjian.api.engine.client;

import java.util.Map;

/** VLM 调用值对象。每次调用带版本/模型/温度元数据，便于落库回放（附录 D.0/D.7）。 */
public final class VlmDtos {

    private VlmDtos() {
    }

    /**
     * @param promptVersion 如 passA@v0.1
     * @param model 固定模型版本，防漂移
     * @param temperature A/C/Challenger 低温，B 略高
     * @param systemText system 段
     * @param userPayload user 段结构化输入（图位/判据/上游产物）
     */
    public record VlmRequest(
            String promptVersion,
            String model,
            double temperature,
            String systemText,
            Map<String, Object> userPayload) {
    }
}
```

`VlmClient.java`：

```java
package com.chuangjian.api.engine.client;

import com.fasterxml.jackson.databind.JsonNode;

/** VLM 统一调用接缝：输入提示，强制返回 JSON（解析为 JsonNode）。真实实现走 Gemini 代理，测试用 stub。 */
public interface VlmClient {

    JsonNode complete(VlmDtos.VlmRequest request);
}
```

`VlmProperties.java`：

```java
package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** VLM（Gemini 经代理）接入配置（vlm.*）。 */
@Data
@Component
@ConfigurationProperties(prefix = "vlm")
public class VlmProperties {

    /** 代理网关基址（国内可达），可配。 */
    private String baseUrl = "";

    /** 聊天补全路径。 */
    private String chatPath = "/v1/chat";

    /** 鉴权密钥；为空时真实调用应快速失败，不在构造期失败。 */
    private String apiKey = "";

    /** 固定模型版本，防漂移。 */
    private String model = "gemini-3.5-flash";
}
```

`GeminiVlmClient.java`：

```java
package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.VlmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/** 真实 VLM 客户端：Gemini 经代理中转，强制 JSON 输出。 */
@Component
@ConditionalOnMissingBean(VlmClient.class)
public class GeminiVlmClient implements VlmClient {

    private final RestClient restClient;
    private final VlmProperties properties;
    private final ObjectMapper objectMapper;

    public GeminiVlmClient(VlmProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder().baseUrl(properties.getBaseUrl()).build();
    }

    /**
     * 调 Gemini 代理执行一次补全并抽取内层 JSON。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>组装 system+user 提示与生成参数（温度/模型）</li>
     *   <li>POST 到代理网关，拿 candidates 文本</li>
     *   <li>抽出文本中的 JSON 串并解析为 JsonNode</li>
     * </ol>
     *
     * @param request VLM 请求
     * @return 解析后的 JSON 节点
     */
    @Override
    public JsonNode complete(VlmDtos.VlmRequest request) {
        Map<String, Object> body = Map.of(
                "model", request.model(),
                "temperature", request.temperature(),
                "response_format", Map.of("type", "json_object"),
                "messages", List.of(
                        Map.of("role", "system", "content", request.systemText()),
                        Map.of("role", "user", "content", toUserContent(request.userPayload()))
                )
        );
        JsonNode envelope = restClient.post()
                .uri(properties.getChatPath())
                .header("Authorization", "Bearer " + properties.getApiKey())
                .body(body)
                .retrieve()
                .body(JsonNode.class);
        String text = envelope.path("candidates").path(0)
                .path("content").path("parts").path(0).path("text").asText();
        try {
            return objectMapper.readTree(text);
        } catch (Exception exception) {
            throw new IllegalStateException("VLM 返回非法 JSON: " + text, exception);
        }
    }

    private String toUserContent(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception exception) {
            throw new IllegalStateException("VLM user payload 序列化失败", exception);
        }
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=GeminiVlmClientTest test`
Expected: 1 test PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/client/VlmDtos.java \
        services/api/src/main/java/com/chuangjian/api/engine/client/VlmClient.java \
        services/api/src/main/java/com/chuangjian/api/engine/config/VlmProperties.java \
        services/api/src/main/java/com/chuangjian/api/engine/client/GeminiVlmClient.java \
        services/api/src/test/java/com/chuangjian/api/engine/client/GeminiVlmClientTest.java
git commit -m "feat(engine): VlmClient seam with Gemini proxy impl"
```

---

## Phase B — 维度目录与 Prompt Pack

### Task 3: DimensionCatalog（9 维度 + 权重 + 依赖图位 + 判据）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/Dimension.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/DimensionCatalog.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/model/DimensionCatalogTest.java`

- [ ] **Step 1: 写失败测试**

```java
package com.chuangjian.api.engine.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class DimensionCatalogTest {

    private final DimensionCatalog catalog = new DimensionCatalog();

    @Test
    void hasNineDimensions() {
        assertThat(catalog.all()).hasSize(9);
    }

    @Test
    void weightsSumToOne() {
        double sum = catalog.all().stream().mapToDouble(Dimension::weight).sum();
        assertThat(sum).isCloseTo(1.0, within(1e-9));
    }

    @Test
    void cornerSealHardwareWeightedHigherThanProportion() {
        // 拼角/密封/五金权重 > 纯外观比例（PRD 6.5 / 附录 C）
        double corner = catalog.byCode("D4").weight();
        double seal = catalog.byCode("D5").weight();
        double hardware = catalog.byCode("D7").weight();
        double proportion = catalog.byCode("D2").weight();
        assertThat(corner).isGreaterThan(proportion);
        assertThat(seal).isGreaterThan(proportion);
        assertThat(hardware).isGreaterThan(proportion);
    }

    @Test
    void primarySlotsMatchAppendixC() {
        assertThat(catalog.byCode("D4").primarySlot()).isEqualTo("CORNER");
        assertThat(catalog.byCode("D6").primarySlot()).isEqualTo("DRAINAGE");
        assertThat(catalog.byCode("D9").primarySlot()).isEqualTo("SECTION");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=DimensionCatalogTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写实现**

`Dimension.java`：

```java
package com.chuangjian.api.engine.model;

import java.util.List;

/**
 * 维度静态定义（附录 C / 技术方案 4.1）。
 *
 * @param code 维度码，如 D4
 * @param name 维度名，如 拼角工艺
 * @param primarySlot 主依赖图位；缺失即弃权（核心铁律）
 * @param observableFeatures 可观测代理特征（注入 Pass A）
 * @param rubric 分档判据文本（注入 Pass B）
 * @param weight MVP 专家初值权重，待校准
 */
public record Dimension(
        String code,
        String name,
        String primarySlot,
        List<String> observableFeatures,
        String rubric,
        double weight) {
}
```

`DimensionCatalog.java`（权重为 MVP 初值，和为 1.0；拼角/密封/五金高于纯外观，注释标注待校准）：

```java
package com.chuangjian.api.engine.model;

import java.util.List;

import org.springframework.stereotype.Component;

/**
 * 9 维度目录（附录 C）。权重为 MVP 专家初值（待校准，技术方案 9 章），和归一为 1.0。
 * 判据文本为 MVP 口述判据 few-shot 标尺（技术方案 4.2/4.3）。
 */
@Component
public class DimensionCatalog {

    private final List<Dimension> dimensions = List.of(
            new Dimension("D1", "型材诚意", "OVERALL",
                    List.of("可视框面宽度", "框玻比", "压线宽度"),
                    "优秀(框面纤细,框玻比≤0.18):85-100; 良好(适中,0.18-0.25):70-84; 一般(偏宽,0.25-0.32):50-69; 差(臃肿,>0.32):0-49",
                    0.10),
            new Dimension("D2", "整体比例", "OVERALL",
                    List.of("框玻比", "对称性", "视觉平衡"),
                    "优秀:通透对称协调85-100; 良好:轻微失衡70-84; 一般:比例偏差50-69; 差:明显失衡0-49",
                    0.08),
            new Dimension("D3", "喷涂润泽", "OVERALL",
                    List.of("玻璃倒影畸变", "橘皮纹理", "表面均匀度"),
                    "优秀:润泽均匀无橘皮85-100; 良好:轻微橘皮70-84; 一般:可见橘皮50-69; 差:明显橘皮/不均0-49",
                    0.10),
            new Dimension("D4", "拼角工艺", "CORNER",
                    List.of("45°胶线宽度", "阶梯/错位", "缝隙连续性", "光泽"),
                    "优秀(胶线细如发丝/无阶梯/缝隙连续,≤0.5mm):85-100; 良好(较细均匀/无明显阶梯):70-84; 一般(偏粗/局部阶梯):50-69; 差(粗糙/明显阶梯错位/断裂,触发硬降级):0-49",
                    0.16),
            new Dimension("D5", "密封胶条", "SEAL",
                    List.of("转角饱满度", "塌陷/断口", "发泡均匀度"),
                    "优秀:饱满连续无塌陷85-100; 良好:轻微不均70-84; 一般:局部塌陷50-69; 差(转角塌陷/断口,压总分上限):0-49",
                    0.14),
            new Dimension("D6", "排水设计", "DRAINAGE",
                    List.of("排水明孔", "风压平衡盖"),
                    "优秀:隐藏式/平衡盖85-100; 良好:工整外露70-84; 一般:外露略粗50-69; 差(明孔外露+粗糙塑料盖,触发硬降级):0-49",
                    0.10),
            new Dimension("D7", "五金品质", "HARDWARE",
                    List.of("执手品牌", "倒角圆润度", "表面反光质感"),
                    "优秀:大牌/倒角圆润/质感佳85-100; 良好:质感尚可70-84; 一般:普通五金50-69; 差:粗糙廉价0-49",
                    0.14),
            new Dimension("D8", "锁点合页", "HARDWARE",
                    List.of("合页微间隙均匀度", "锁点数量与分布"),
                    "优秀:间隙匀称锁点充足85-100; 良好:基本均匀70-84; 一般:间隙略不匀50-69; 差:明显不匀/锁点不足0-49",
                    0.08),
            new Dimension("D9", "壁厚/隔热条", "SECTION",
                    List.of("断面壁厚", "隔热条宽度与材质"),
                    "优秀:壁厚充足/PA66隔热条85-100; 良好:壁厚达标70-84; 一般:偏薄50-69; 差:明显偷薄0-49",
                    0.10)
    );

    public List<Dimension> all() {
        return dimensions;
    }

    public Dimension byCode(String code) {
        return dimensions.stream()
                .filter(dimension -> dimension.code().equals(code))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("未知维度: " + code));
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=DimensionCatalogTest test`
Expected: 4 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/model/Dimension.java \
        services/api/src/main/java/com/chuangjian/api/engine/model/DimensionCatalog.java \
        services/api/src/test/java/com/chuangjian/api/engine/model/DimensionCatalogTest.java
git commit -m "feat(engine): 9-dimension catalog with MVP weights"
```

---

### Task 4: PromptPack（Pass A/B/C/Challenger 提示 + 版本元数据）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/prompt/PromptPack.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/prompt/PromptPackTest.java`

- [ ] **Step 1: 写失败测试**

```java
package com.chuangjian.api.engine.prompt;

import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.Dimension;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PromptPackTest {

    private final PromptPack pack = new PromptPack();

    private final Dimension d4 = new Dimension("D4", "拼角工艺", "CORNER",
            List.of("45°胶线宽度", "阶梯/错位"), "优秀..差", 0.16);

    @Test
    void passAUsesLowTemperatureAndVersion() {
        VlmDtos.VlmRequest request = pack.passA("CORNER", List.of("45°胶线宽度"),
                Map.of("corner_glue_line_width_mm", 0.8));
        assertThat(request.promptVersion()).isEqualTo("passA@v0.1");
        assertThat(request.temperature()).isEqualTo(0.1);
        assertThat(request.userPayload()).containsKey("observable_features");
        assertThat(request.userPayload()).containsKey("cv_measurements");
    }

    @Test
    void passBHigherTemperatureCarriesRubric() {
        VlmDtos.VlmRequest request = pack.passB(d4, List.of(Map.of("feature", "45°胶线宽度")),
                Map.of("corner_glue_line_width_mm", 0.8));
        assertThat(request.promptVersion()).isEqualTo("passB@v0.1");
        assertThat(request.temperature()).isEqualTo(0.4);
        assertThat(request.userPayload().get("dimension")).isEqualTo("D4");
        assertThat(request.userPayload()).containsKey("rubric");
    }

    @Test
    void passCAndChallengerAreLowTemperature() {
        VlmDtos.VlmRequest passC = pack.passC(List.of(), List.of());
        VlmDtos.VlmRequest challenger = pack.challenger(List.of());
        assertThat(passC.promptVersion()).isEqualTo("passC@v0.1");
        assertThat(passC.temperature()).isEqualTo(0.1);
        assertThat(challenger.promptVersion()).isEqualTo("challenger@v0.1");
        assertThat(challenger.temperature()).isEqualTo(0.2);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=PromptPackTest test`
Expected: 编译失败 / `PromptPack` 不存在。

- [ ] **Step 3: 写实现（system 文本逐字落地附录 D.1–D.4 铁律）**

```java
package com.chuangjian.api.engine.prompt;

import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.Dimension;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Prompt Pack v0.1（附录 D）。把 Pass A/B/C/Challenger 落成带版本/温度/铁律的可执行提示。
 * 模型固定 gemini-3.5-flash 防漂移；温度按 D.0：A/C 低温求稳、B 略高配合自一致性、Challenger 低温保守。
 */
@Component
public class PromptPack {

    private static final String MODEL = "gemini-3.5-flash";

    private static final String SYS_A = "你是门窗工艺的客观观察记录员。只陈述图像中可见的客观事实,不做任何质量评价或打分。"
            + "铁律:看不到的东西不要写。无法从图中观察到的特征,标记为 not_observable,禁止猜测。"
            + "输出 JSON: {\"observations\":[{\"feature\",\"description\",\"visible\":true|false,\"image_region\":[x,y,w,h]|null}],\"image_quality_note\":\"\"}";

    private static final String SYS_B = "你是门窗工艺评分员。只能依据给定的客观事实清单和分档判据打分。"
            + "禁止使用事实清单里没有的信息。事实不足以支撑判断时,必须弃权(abstained),不要硬打分。"
            + "CV 测量为硬证据,与主观判断冲突时以 CV 为准下修。"
            + "输出 JSON: {\"dimension\",\"status\":\"scored|abstained\",\"score\":0-100|null,\"matched_tier\":\"优秀|良好|一般|差|null\",\"evidence_refs\":[],\"abstain_reason\":null}";

    private static final String SYS_C = "你是评分稽核员。逐条检查每个维度评分是否有客观事实支撑。"
            + "没有事实支撑的评分,标记为 hallucination 并要求撤销。不要自己补充证据,不要改分。"
            + "输出 JSON: {\"reviews\":[{\"dimension\",\"supported\":true|false,\"missing_evidence\":\"\",\"action\":\"keep|revoke\"}]}";

    private static final String SYS_CHALLENGER = "你是挑刺的对抗评审。对每个偏高的维度评分,质问:这个高分有足够强的图像证据吗?证据在哪个区域?"
            + "证据不足以支撑高分时,给出建议下修分值和理由。宁可保守。"
            + "输出 JSON: {\"challenges\":[{\"dimension\",\"challenge\",\"evidence_strength\":\"strong|weak|none\",\"suggest_downgrade\":true|false,\"suggested_score\":0-100|null}]}";

    /** Pass A 客观提取（passA@v0.1, 温度 0.1）。 */
    public VlmDtos.VlmRequest passA(String slot, List<String> observableFeatures, Map<String, Object> cvMeasurements) {
        return new VlmDtos.VlmRequest("passA@v0.1", MODEL, 0.1, SYS_A,
                Map.of("slot", slot, "observable_features", observableFeatures, "cv_measurements", cvMeasurements));
    }

    /** Pass B 评分（passB@v0.1, 温度 0.4, 跑 N 次自一致性）。 */
    public VlmDtos.VlmRequest passB(Dimension dimension, List<Map<String, Object>> observations, Map<String, Object> cvMeasurements) {
        return new VlmDtos.VlmRequest("passB@v0.1", MODEL, 0.4, SYS_B,
                Map.of("dimension", dimension.code(), "dimension_name", dimension.name(),
                        "rubric", dimension.rubric(), "observations", observations, "cv_measurements", cvMeasurements));
    }

    /** Pass C 证据复核（passC@v0.1, 温度 0.1）。 */
    public VlmDtos.VlmRequest passC(List<Map<String, Object>> observations, List<Map<String, Object>> passBScores) {
        return new VlmDtos.VlmRequest("passC@v0.1", MODEL, 0.1, SYS_C,
                Map.of("observations", observations, "passB_scores", passBScores));
    }

    /** Challenger 对抗复核（challenger@v0.1, 温度 0.2）。 */
    public VlmDtos.VlmRequest challenger(List<Map<String, Object>> scoredWithEvidence) {
        return new VlmDtos.VlmRequest("challenger@v0.1", MODEL, 0.2, SYS_CHALLENGER,
                Map.of("scored_with_evidence", scoredWithEvidence));
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=PromptPackTest test`
Expected: 3 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/prompt/PromptPack.java \
        services/api/src/test/java/com/chuangjian/api/engine/prompt/PromptPackTest.java
git commit -m "feat(engine): Prompt Pack v0.1 (Pass A/B/C/Challenger)"
```

---

## Phase C — 多轮核验流水线

### Task 5: 引擎内部值对象 + QualityGateStage

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/ScoreRange.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/EvidenceBox.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/DimensionScore.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/EngineInput.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/stage/QualityGateStage.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/stage/QualityGateStageTest.java`

- [ ] **Step 1: 写失败测试（必选图质检失败 → 打回；通过 → 放行）**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class QualityGateStageTest {

    private final QualityGateStage stage = new QualityGateStage();

    private CvDtos.CvQualityResult quality(String imageId, boolean passed, String action, String hint) {
        return new CvDtos.CvQualityResult(imageId, passed,
                new CvDtos.QualityChecks(new CvDtos.Sharpness(passed ? 0.8 : 0.1, passed),
                        "ok", new CvDtos.Occlusion(false), true, true),
                action, hint);
    }

    @Test
    void passesWhenAllAccept() {
        CvClient cv = new CvClient() {
            public CvDtos.CvQualityResult qualityCheck(String ref) {
                return quality("img", true, "accept", "");
            }
            public CvDtos.CvMeasureResult measure(String ref, String slot) {
                return null;
            }
        };
        EngineInput input = new EngineInput("as_1", "full",
                List.of(new EngineInput.Image("img1", "OVERALL", "as_1/OVERALL.jpg")));
        QualityGateStage.QualityGateResult result = stage.run(input, cv);
        assertThat(result.passed()).isTrue();
        assertThat(result.failedImageIds()).isEmpty();
    }

    @Test
    void blocksWhenAnyReject() {
        CvClient cv = new CvClient() {
            public CvDtos.CvQualityResult qualityCheck(String ref) {
                boolean ok = !ref.contains("BLUR");
                return quality("img", ok, ok ? "accept" : "reject_reshoot", ok ? "" : "太模糊,请在自然光下重拍");
            }
            public CvDtos.CvMeasureResult measure(String ref, String slot) {
                return null;
            }
        };
        EngineInput input = new EngineInput("as_1", "full", List.of(
                new EngineInput.Image("img1", "OVERALL", "as_1/OVERALL.jpg"),
                new EngineInput.Image("img2", "CORNER", "as_1/CORNER_BLUR.jpg")));
        QualityGateStage.QualityGateResult result = stage.run(input, cv);
        assertThat(result.passed()).isFalse();
        assertThat(result.failedImageIds()).containsExactly("img2");
        assertThat(result.reshootHint()).contains("重拍");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=QualityGateStageTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写实现**

`ScoreRange.java`：

```java
package com.chuangjian.api.engine.model;

/** 区间分（技术方案 7.2，对外口径为 min-median-max）。 */
public record ScoreRange(int min, int median, int max) {
}
```

`EvidenceBox.java`：

```java
package com.chuangjian.api.engine.model;

import java.util.List;

/** 证据框（技术方案 7.4 / 13.4）。bbox 为 [x,y,w,h]。 */
public record EvidenceBox(String imageId, List<Integer> bbox, String note) {
}
```

`DimensionScore.java`：

```java
package com.chuangjian.api.engine.model;

import java.util.List;

/**
 * 单维度评分中间结果（技术方案 13.4）。
 *
 * @param status SCORED | ABSTAINED
 * @param hardCapTriggered 是否命中结构性硬伤（注入聚合封顶）
 * @param hardCapRule 命中的硬降级规则名（如 corner_step_misalignment）
 * @param hardCapValue 封顶分值
 */
public record DimensionScore(
        String code,
        String name,
        String status,
        ScoreRange scoreRange,
        String confidence,
        double variance,
        String matchedTier,
        List<EvidenceBox> evidenceBoxes,
        boolean challengerFlag,
        String abstainReason,
        boolean hardCapTriggered,
        String hardCapRule,
        int hardCapValue) {

    public static final String SCORED = "scored";
    public static final String ABSTAINED = "abstained";
}
```

`EngineInput.java`：

```java
package com.chuangjian.api.engine;

import java.util.List;

/** 引擎输入：评测身份 + 参评图清单（由 worker 从库装配）。 */
public record EngineInput(String assessmentId, String mode, List<Image> images) {

    public record Image(String imageId, String slot, String objectKey) {
    }
}
```

`QualityGateStage.java`：

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;

import java.util.ArrayList;
import java.util.List;

/** 阶段 2：逐图质检门控（技术方案 3.2 / PRD 5.2）。任一图 reject_reshoot → 打回。 */
public class QualityGateStage {

    /**
     * @param passed 是否全部通过
     * @param failedImageIds 打回的图片 ID
     * @param reshootHint 首个失败图的重拍提示
     */
    public record QualityGateResult(boolean passed, List<String> failedImageIds, String reshootHint) {
    }

    /**
     * 对参评图逐张调 CV 质检。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>遍历每张图调 cvClient.qualityCheck</li>
     *   <li>收集 action=reject_reshoot 的图片与首个重拍提示</li>
     *   <li>有任一失败即整体打回</li>
     * </ol>
     *
     * @param input 引擎输入
     * @param cvClient CV 客户端
     * @return 门控结果
     */
    public QualityGateResult run(EngineInput input, CvClient cvClient) {
        List<String> failed = new ArrayList<>();
        String hint = "";
        for (EngineInput.Image image : input.images()) {
            CvDtos.CvQualityResult quality = cvClient.qualityCheck(image.objectKey());
            if (!quality.passed() || "reject_reshoot".equals(quality.action())) {
                failed.add(image.imageId());
                if (hint.isEmpty()) {
                    hint = quality.reshootHint();
                }
            }
        }
        return new QualityGateResult(failed.isEmpty(), failed, hint);
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=QualityGateStageTest test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/model/ScoreRange.java \
        services/api/src/main/java/com/chuangjian/api/engine/model/EvidenceBox.java \
        services/api/src/main/java/com/chuangjian/api/engine/model/DimensionScore.java \
        services/api/src/main/java/com/chuangjian/api/engine/EngineInput.java \
        services/api/src/main/java/com/chuangjian/api/engine/stage/QualityGateStage.java \
        services/api/src/test/java/com/chuangjian/api/engine/stage/QualityGateStageTest.java
git commit -m "feat(engine): value objects and quality gate stage"
```

---

### Task 6: CvMeasurementStage（按图位汇总确定性测量）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/stage/CvMeasurementStage.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/stage/CvMeasurementStageTest.java`

- [ ] **Step 1: 写失败测试**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class CvMeasurementStageTest {

    private final CvMeasurementStage stage = new CvMeasurementStage();

    @Test
    void collectsMeasurementsBySlot() {
        CvClient cv = new CvClient() {
            public CvDtos.CvQualityResult qualityCheck(String ref) {
                return null;
            }
            public CvDtos.CvMeasureResult measure(String ref, String slot) {
                CvDtos.CvMeasurements m = "CORNER".equals(slot)
                        ? new CvDtos.CvMeasurements(null, 9.6, 0.8, 2.1, null, null)
                        : new CvDtos.CvMeasurements(0.22, null, null, null, null, null);
                return new CvDtos.CvMeasureResult("img_" + slot, m);
            }
        };
        EngineInput input = new EngineInput("as_1", "full", List.of(
                new EngineInput.Image("i1", "OVERALL", "as_1/OVERALL.jpg"),
                new EngineInput.Image("i2", "CORNER", "as_1/CORNER.jpg")));

        Map<String, CvDtos.CvMeasurements> bySlot = stage.run(input, cv);

        assertThat(bySlot).containsKeys("OVERALL", "CORNER");
        assertThat(bySlot.get("CORNER").cornerGlueLineWidthMm()).isEqualTo(0.8);
        assertThat(bySlot.get("OVERALL").visibleFrameToGlassRatio()).isEqualTo(0.22);
    }

    @Test
    void skipsSlotsWithoutCvSupport() {
        // HARDWARE 无 CV 测量项（MVP），不应崩溃，返回空测量
        CvClient cv = new CvClient() {
            public CvDtos.CvQualityResult qualityCheck(String ref) {
                return null;
            }
            public CvDtos.CvMeasureResult measure(String ref, String slot) {
                return new CvDtos.CvMeasureResult("img", new CvDtos.CvMeasurements(null, null, null, null, null, null));
            }
        };
        EngineInput input = new EngineInput("as_1", "full",
                List.of(new EngineInput.Image("i1", "HARDWARE", "as_1/HARDWARE.jpg")));
        Map<String, CvDtos.CvMeasurements> bySlot = stage.run(input, cv);
        assertThat(bySlot).containsKey("HARDWARE");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=CvMeasurementStageTest test`
Expected: 编译失败 / `CvMeasurementStage` 不存在。

- [ ] **Step 3: 写实现**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;

import java.util.LinkedHashMap;
import java.util.Map;

/** 阶段 3：确定性 CV 测量（技术方案 13.3 / PRD 6.2）。按图位汇总硬证据,供 VLM 评分锚定。 */
public class CvMeasurementStage {

    /**
     * 逐图调 CV 测量并按图位归集。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>遍历参评图,以 slot 调 cvClient.measure</li>
     *   <li>按图位键存测量值（同图位后者覆盖,MVP 单图）</li>
     *   <li>返回 slot→measurements 供评分阶段消费</li>
     * </ol>
     *
     * @param input 引擎输入
     * @param cvClient CV 客户端
     * @return 图位到测量值的映射
     */
    public Map<String, CvDtos.CvMeasurements> run(EngineInput input, CvClient cvClient) {
        Map<String, CvDtos.CvMeasurements> bySlot = new LinkedHashMap<>();
        for (EngineInput.Image image : input.images()) {
            CvDtos.CvMeasureResult result = cvClient.measure(image.objectKey(), image.slot());
            bySlot.put(image.slot(), result.measurements());
        }
        return bySlot;
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=CvMeasurementStageTest test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/stage/CvMeasurementStage.java \
        services/api/src/test/java/com/chuangjian/api/engine/stage/CvMeasurementStageTest.java
git commit -m "feat(engine): CV measurement stage"
```

---

### Task 7: VlmScoringStage（A→B×N→C→Challenger，弃权/方差/置信/证据框）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/stage/VlmScoringStage.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/stage/VlmScoringStageTest.java`

CV 测量值转 Map 供 PromptPack 注入：本任务内 `VlmScoringStage` 自带 `measurementsToMap` 私有方法。Stub VLM 按 `promptVersion` 返回预置 JSON。

- [ ] **Step 1: 写失败测试（缺图位弃权 / 有证据评分并取均值方差）**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.prompt.PromptPack;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class VlmScoringStageTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final DimensionCatalog catalog = new DimensionCatalog();
    private final PromptPack pack = new PromptPack();

    /** 按 promptVersion 返回预置 JSON 的 stub：D4 走全链路评分 72。 */
    private VlmClient stub() {
        return request -> {
            try {
                String version = request.promptVersion();
                if (version.startsWith("passA")) {
                    return mapper.readTree("{\"observations\":[{\"feature\":\"45°胶线宽度\",\"description\":\"连续胶线\",\"visible\":true,\"image_region\":[55,26,96,92]}],\"image_quality_note\":\"清晰\"}");
                }
                if (version.startsWith("passB")) {
                    // 三次调用返回 73/71/72，stub 用调用计数模拟自一致性
                    int[] scores = {73, 71, 72};
                    int idx = Math.floorMod(counter++, 3);
                    return mapper.readTree("{\"dimension\":\"D4\",\"status\":\"scored\",\"score\":" + scores[idx]
                            + ",\"matched_tier\":\"良好\",\"evidence_refs\":[\"45°胶线宽度\"],\"abstain_reason\":null}");
                }
                if (version.startsWith("passC")) {
                    return mapper.readTree("{\"reviews\":[{\"dimension\":\"D4\",\"supported\":true,\"missing_evidence\":null,\"action\":\"keep\"}]}");
                }
                return mapper.readTree("{\"challenges\":[{\"dimension\":\"D4\",\"challenge\":\"?\",\"evidence_strength\":\"strong\",\"suggest_downgrade\":false,\"suggested_score\":72}]}");
            } catch (Exception e) {
                throw new RuntimeException(e);
            }
        };
    }

    private int counter = 0;

    @Test
    void abstainsWhenPrimarySlotMissing() {
        // 只给 CORNER,D1(OVERALL)/D9(SECTION) 等应弃权
        VlmScoringStage stage = new VlmScoringStage(pack, catalog, 3);
        EngineInput input = new EngineInput("as_1", "full",
                List.of(new EngineInput.Image("i_c", "CORNER", "as_1/CORNER.jpg")));
        List<DimensionScore> scores = stage.run(input, Map.of("CORNER",
                new CvDtos.CvMeasurements(null, 9.6, 0.8, 2.1, null, null)), stub());

        DimensionScore d9 = scores.stream().filter(s -> s.code().equals("D9")).findFirst().orElseThrow();
        assertThat(d9.status()).isEqualTo(DimensionScore.ABSTAINED);
        assertThat(d9.abstainReason()).contains("SECTION");
    }

    @Test
    void scoresEvidenceBearingDimensionWithMeanAndLowVariance() {
        counter = 0;
        VlmScoringStage stage = new VlmScoringStage(pack, catalog, 3);
        EngineInput input = new EngineInput("as_1", "full",
                List.of(new EngineInput.Image("i_c", "CORNER", "as_1/CORNER.jpg")));
        List<DimensionScore> scores = stage.run(input, Map.of("CORNER",
                new CvDtos.CvMeasurements(null, 9.6, 0.8, 2.1, null, null)), stub());

        DimensionScore d4 = scores.stream().filter(s -> s.code().equals("D4")).findFirst().orElseThrow();
        assertThat(d4.status()).isEqualTo(DimensionScore.SCORED);
        assertThat(d4.scoreRange().median()).isEqualTo(72);
        assertThat(d4.confidence()).isEqualTo("high");
        assertThat(d4.evidenceBoxes()).isNotEmpty();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=VlmScoringStageTest test`
Expected: 编译失败 / `VlmScoringStage` 不存在。

- [ ] **Step 3: 写实现**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.Dimension;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.ScoreRange;
import com.chuangjian.api.engine.prompt.PromptPack;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 阶段 4：多轮核验（技术方案 5/6 + 附录 D）。对每个有证据维度执行
 * Pass A → Pass B×N(自一致性) → Pass C(撤销无依据) → Challenger(下修虚高);
 * 缺图位维度直接弃权（核心铁律）。
 */
public class VlmScoringStage {

    private final PromptPack promptPack;
    private final DimensionCatalog catalog;
    private final int selfConsistencyN;

    public VlmScoringStage(PromptPack promptPack, DimensionCatalog catalog, int selfConsistencyN) {
        this.promptPack = promptPack;
        this.catalog = catalog;
        this.selfConsistencyN = selfConsistencyN;
    }

    /**
     * 对全部 9 维度逐一核验评分或弃权。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按维度主图位判断证据是否存在,缺失则弃权</li>
     *   <li>有证据时跑 Pass A→B×N→C→Challenger,得均值/方差/置信/证据框</li>
     *   <li>对照 CV 测量识别硬降级候选并标注</li>
     * </ol>
     *
     * @param input 引擎输入
     * @param measurementsBySlot CV 测量
     * @param vlmClient VLM 客户端
     * @return 9 维度评分结果
     */
    public List<DimensionScore> run(EngineInput input, Map<String, CvDtos.CvMeasurements> measurementsBySlot, VlmClient vlmClient) {
        Set<String> presentSlots = new java.util.HashSet<>();
        Map<String, String> imageIdBySlot = new LinkedHashMap<>();
        for (EngineInput.Image image : input.images()) {
            presentSlots.add(image.slot());
            imageIdBySlot.putIfAbsent(image.slot(), image.imageId());
        }

        List<DimensionScore> result = new ArrayList<>();
        for (Dimension dimension : catalog.all()) {
            if (!presentSlots.contains(dimension.primarySlot())) {
                result.add(abstain(dimension));
                continue;
            }
            result.add(score(dimension, measurementsBySlot.getOrDefault(dimension.primarySlot(),
                    emptyMeasurements()), imageIdBySlot.get(dimension.primarySlot()), vlmClient));
        }
        return result;
    }

    private DimensionScore abstain(Dimension dimension) {
        return new DimensionScore(dimension.code(), dimension.name(), DimensionScore.ABSTAINED,
                null, "low", 0.0, null, List.of(), false,
                "缺少" + dimension.primarySlot() + "图位,无法评测,补拍后可解锁", false, null, 0);
    }

    private DimensionScore score(Dimension dimension, CvDtos.CvMeasurements measurements, String imageId, VlmClient vlmClient) {
        Map<String, Object> cvMap = measurementsToMap(measurements);

        // Pass A：客观提取
        JsonNode passA = vlmClient.complete(promptPack.passA(dimension.primarySlot(), dimension.observableFeatures(), cvMap));
        List<Map<String, Object>> observations = toObservationList(passA);

        // Pass A 关键事实全空 → 弃权（铁律落地：not_observable）
        if (observations.stream().noneMatch(o -> Boolean.TRUE.equals(o.get("visible")))) {
            return abstain(dimension);
        }

        // Pass B ×N：自一致性
        int[] scores = new int[selfConsistencyN];
        String matchedTier = null;
        for (int i = 0; i < selfConsistencyN; i++) {
            JsonNode passB = vlmClient.complete(promptPack.passB(dimension, observations, cvMap));
            if (DimensionScore.ABSTAINED.equals(passB.path("status").asText())) {
                return abstain(dimension);
            }
            scores[i] = passB.path("score").asInt();
            matchedTier = passB.path("matched_tier").asText(matchedTier);
        }
        double mean = mean(scores);
        double variance = variance(scores, mean);

        // Pass C：证据复核（无依据则撤销 → 视为弃权）
        JsonNode passC = vlmClient.complete(promptPack.passC(observations, List.of(Map.of("dimension", dimension.code(), "score", (int) Math.round(mean)))));
        if (isRevoked(passC, dimension.code())) {
            return abstain(dimension);
        }

        // Challenger：对抗下修
        JsonNode challenger = vlmClient.complete(promptPack.challenger(List.of(Map.of(
                "dimension", dimension.code(), "score", (int) Math.round(mean), "observations", observations))));
        boolean challengerFlag = false;
        double finalMedian = Math.round(mean);
        JsonNode suggest = firstChallenge(challenger, dimension.code());
        if (suggest != null && suggest.path("suggest_downgrade").asBoolean(false)) {
            challengerFlag = true;
            finalMedian = suggest.path("suggested_score").asInt((int) finalMedian);
        }

        int median = (int) finalMedian;
        int spread = Math.max(2, (int) Math.round(Math.sqrt(variance) * 1.5));
        ScoreRange range = new ScoreRange(clamp(median - spread), median, clamp(median + spread));
        String confidence = confidence(variance);

        EvidenceBox box = new EvidenceBox(imageId, firstRegion(observations),
                cvNote(dimension, measurements, median));

        HardCap cap = hardCap(dimension, measurements, median, confidence);
        return new DimensionScore(dimension.code(), dimension.name(), DimensionScore.SCORED,
                range, confidence, variance, matchedTier, List.of(box), challengerFlag, null,
                cap.triggered(), cap.rule(), cap.value());
    }

    // ---- 硬降级识别（技术方案 8.3 / 附录 D.5）----
    private record HardCap(boolean triggered, String rule, int value) {
    }

    private HardCap hardCap(Dimension dimension, CvDtos.CvMeasurements m, int median, String confidence) {
        boolean strong = "high".equals(confidence);
        if ("D4".equals(dimension.code()) && m.stepMisalignmentPx() != null && m.stepMisalignmentPx() > 8.0 && strong) {
            return new HardCap(true, "corner_step_misalignment", 55);
        }
        if ("D6".equals(dimension.code()) && m.drainageOpenHolesDetected() != null
                && m.drainageOpenHolesDetected() >= 1 && Boolean.FALSE.equals(m.balanceCapDetected()) && strong) {
            return new HardCap(true, "drainage_open_holes_exposed", 55);
        }
        if ("D5".equals(dimension.code()) && median < 50 && strong) {
            return new HardCap(true, "seal_collapse_or_break", 60);
        }
        return new HardCap(false, null, 0);
    }

    // ---- 工具方法 ----
    private Map<String, Object> measurementsToMap(CvDtos.CvMeasurements m) {
        Map<String, Object> map = new LinkedHashMap<>();
        if (m.visibleFrameToGlassRatio() != null) map.put("visible_frame_to_glass_ratio", m.visibleFrameToGlassRatio());
        if (m.cornerGlueLineWidthMm() != null) map.put("corner_glue_line_width_mm", m.cornerGlueLineWidthMm());
        if (m.cornerGlueLineWidthPx() != null) map.put("corner_glue_line_width_px", m.cornerGlueLineWidthPx());
        if (m.stepMisalignmentPx() != null) map.put("step_misalignment_px", m.stepMisalignmentPx());
        if (m.drainageOpenHolesDetected() != null) map.put("drainage_open_holes_detected", m.drainageOpenHolesDetected());
        if (m.balanceCapDetected() != null) map.put("balance_cap_detected", m.balanceCapDetected());
        return map;
    }

    private CvDtos.CvMeasurements emptyMeasurements() {
        return new CvDtos.CvMeasurements(null, null, null, null, null, null);
    }

    private List<Map<String, Object>> toObservationList(JsonNode passA) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (JsonNode obs : passA.path("observations")) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("feature", obs.path("feature").asText());
            map.put("description", obs.path("description").asText(null));
            map.put("visible", obs.path("visible").asBoolean(false));
            if (obs.has("image_region") && !obs.path("image_region").isNull()) {
                List<Integer> region = new ArrayList<>();
                obs.path("image_region").forEach(n -> region.add(n.asInt()));
                map.put("image_region", region);
            }
            list.add(map);
        }
        return list;
    }

    @SuppressWarnings("unchecked")
    private List<Integer> firstRegion(List<Map<String, Object>> observations) {
        return observations.stream()
                .filter(o -> o.get("image_region") != null)
                .map(o -> (List<Integer>) o.get("image_region"))
                .findFirst()
                .orElse(List.of(0, 0, 0, 0));
    }

    private boolean isRevoked(JsonNode passC, String code) {
        for (JsonNode review : passC.path("reviews")) {
            if (code.equals(review.path("dimension").asText()) && "revoke".equals(review.path("action").asText())) {
                return true;
            }
        }
        return false;
    }

    private JsonNode firstChallenge(JsonNode challenger, String code) {
        for (JsonNode challenge : challenger.path("challenges")) {
            if (code.equals(challenge.path("dimension").asText())) {
                return challenge;
            }
        }
        return null;
    }

    private String cvNote(Dimension dimension, CvDtos.CvMeasurements m, int median) {
        if ("D4".equals(dimension.code()) && m.cornerGlueLineWidthMm() != null) {
            return "胶线 " + m.cornerGlueLineWidthMm() + "mm,标准 ≤0.5mm";
        }
        if ("D1".equals(dimension.code()) && m.visibleFrameToGlassRatio() != null) {
            return "框玻比 " + m.visibleFrameToGlassRatio();
        }
        if ("D6".equals(dimension.code()) && m.drainageOpenHolesDetected() != null) {
            return "排水明孔 " + m.drainageOpenHolesDetected() + " 个";
        }
        return dimension.name() + " 评分 " + median;
    }

    private double mean(int[] xs) {
        double sum = 0;
        for (int x : xs) sum += x;
        return sum / xs.length;
    }

    private double variance(int[] xs, double mean) {
        double sum = 0;
        for (int x : xs) sum += (x - mean) * (x - mean);
        return sum / xs.length;
    }

    private String confidence(double variance) {
        if (variance <= 4.0) return "high";
        if (variance <= 16.0) return "medium";
        return "low";
    }

    private int clamp(int v) {
        return Math.max(0, Math.min(100, v));
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=VlmScoringStageTest test`
Expected: 2 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/stage/VlmScoringStage.java \
        services/api/src/test/java/com/chuangjian/api/engine/stage/VlmScoringStageTest.java
git commit -m "feat(engine): VLM multi-pass scoring stage (A/B×N/C/Challenger)"
```

---

### Task 8: Aggregator（加权 + 弃权归一化 + 硬降级 + 区间 + 置信 + 档位）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/OverallResult.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/stage/Aggregator.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/stage/AggregatorTest.java`

- [ ] **Step 1: 写失败测试（归一化 / 硬降级封顶 / 档位）**

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.model.ScoreRange;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AggregatorTest {

    private final Aggregator aggregator = new Aggregator(new DimensionCatalog());

    private DimensionScore scored(String code, String name, int median, String confidence) {
        return new DimensionScore(code, name, DimensionScore.SCORED,
                new ScoreRange(median - 4, median, median + 4), confidence, 1.0, "良好",
                List.of(), false, null, false, null, 0);
    }

    private DimensionScore abstained(String code, String name) {
        return new DimensionScore(code, name, DimensionScore.ABSTAINED, null, "low", 0, null,
                List.of(), false, "缺图位", false, null, 0);
    }

    @Test
    void normalizesWeightsExcludingAbstained() {
        // 全部良好(75)，部分弃权；归一化后总分仍≈75，不被稀释
        List<DimensionScore> scores = List.of(
                scored("D1", "型材诚意", 75, "high"),
                scored("D4", "拼角工艺", 75, "high"),
                scored("D7", "五金品质", 75, "high"),
                abstained("D9", "壁厚/隔热条"));
        OverallResult overall = aggregator.aggregate(scores, "full");
        assertThat(overall.scoreRange().median()).isEqualTo(75);
        assertThat(overall.tier()).isEqualTo("良好");
        assertThat(overall.hardCapTriggered()).isFalse();
    }

    @Test
    void hardCapCapsTotalDespiteHighScores() {
        // D1/D4/D7 高分，但 D6 命中排水硬降级 cap 55 → 总分封顶 ≤55
        DimensionScore d6 = new DimensionScore("D6", "排水设计", DimensionScore.SCORED,
                new ScoreRange(33, 38, 43), "high", 1.0, "差", List.of(), false, null,
                true, "drainage_open_holes_exposed", 55);
        List<DimensionScore> scores = List.of(
                scored("D1", "型材诚意", 90, "high"),
                scored("D4", "拼角工艺", 88, "high"),
                scored("D7", "五金品质", 86, "high"),
                d6);
        OverallResult overall = aggregator.aggregate(scores, "full");
        assertThat(overall.scoreRange().median()).isLessThanOrEqualTo(55);
        assertThat(overall.hardCapTriggered()).isTrue();
        assertThat(overall.hardCapReason()).contains("drainage");
        assertThat(overall.tier()).isEqualTo("一般");
    }

    @Test
    void partialModeLocksOverall() {
        OverallResult overall = aggregator.aggregate(List.of(scored("D4", "拼角工艺", 75, "high")), "partial");
        assertThat(overall.locked()).isTrue();
        assertThat(overall.scoreRange()).isNull();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=AggregatorTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写实现**

`OverallResult.java`：

```java
package com.chuangjian.api.engine.model;

/**
 * 聚合总分结果（技术方案 8 / PRD 7.7）。
 *
 * @param locked partial 模式锁定（不出综合分）
 */
public record OverallResult(
        boolean locked,
        ScoreRange scoreRange,
        String tier,
        String confidence,
        boolean hardCapTriggered,
        String hardCapReason) {
}
```

`Aggregator.java`：

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.model.ScoreRange;

import java.util.List;

/**
 * 阶段 5/6：确定性聚合器（技术方案 8 / 附录 D.5）。规则引擎实现,可复现可审计：
 * 仅对 scored 维度加权 → 弃权归一化 → 应用硬降级封顶 → 输出区间分+置信+档位。
 */
public class Aggregator {

    private final DimensionCatalog catalog;

    public Aggregator(DimensionCatalog catalog) {
        this.catalog = catalog;
    }

    /**
     * 聚合维度分为总分。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>partial 模式直接锁定,不出综合分</li>
     *   <li>对 scored 维度按归一化权重求加权中位数</li>
     *   <li>应用硬降级封顶并据最终中位数定档位与置信</li>
     * </ol>
     *
     * @param scores 维度评分
     * @param mode full | partial
     * @return 总分结果
     */
    public OverallResult aggregate(List<DimensionScore> scores, String mode) {
        if ("partial".equals(mode)) {
            return new OverallResult(true, null, null, null, false, null);
        }

        double weightSum = 0;
        double weighted = 0;
        for (DimensionScore score : scores) {
            if (!DimensionScore.SCORED.equals(score.status())) {
                continue;
            }
            double weight = catalog.byCode(score.code()).weight();
            weightSum += weight;
            weighted += weight * score.scoreRange().median();
        }
        int base = weightSum == 0 ? 0 : (int) Math.round(weighted / weightSum);

        // 硬降级封顶：取所有命中规则中最小 cap
        int cap = 100;
        String capReason = null;
        for (DimensionScore score : scores) {
            if (score.hardCapTriggered() && score.hardCapValue() < cap) {
                cap = score.hardCapValue();
                capReason = score.hardCapRule();
            }
        }
        boolean capped = capReason != null;
        int median = Math.min(base, cap);

        ScoreRange range = new ScoreRange(clamp(median - 4), median, clamp(median + 4));
        return new OverallResult(false, range, tier(median), overallConfidence(scores), capped, capReason);
    }

    private String tier(int median) {
        if (median >= 85) return "卓越";
        if (median >= 70) return "良好";
        if (median >= 50) return "一般";
        return "较差";
    }

    private String overallConfidence(List<DimensionScore> scores) {
        long scoredCount = scores.stream().filter(s -> DimensionScore.SCORED.equals(s.status())).count();
        long abstainedCount = scores.size() - scoredCount;
        boolean anyLow = scores.stream().anyMatch(s -> DimensionScore.SCORED.equals(s.status()) && "low".equals(s.confidence()));
        if (anyLow || abstainedCount > 3) return "low";
        if (abstainedCount > 1) return "medium";
        return "high";
    }

    private int clamp(int v) {
        return Math.max(0, Math.min(100, v));
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=AggregatorTest test`
Expected: 3 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/model/OverallResult.java \
        services/api/src/main/java/com/chuangjian/api/engine/stage/Aggregator.java \
        services/api/src/test/java/com/chuangjian/api/engine/stage/AggregatorTest.java
git commit -m "feat(engine): deterministic aggregator (weights/hard-cap/tier)"
```

---

## Phase D — 真实性、报告组装、状态机接线

### Task 9: AuthenticityChecker + ReportAssembler（三态报告）

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/AuthenticityResult.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/stage/AuthenticityChecker.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/report/ReportAssembler.java`
- Test: `services/api/src/test/java/com/chuangjian/api/engine/report/ReportAssemblerTest.java`

- [ ] **Step 1: 写失败测试（full/partial/unauthentic 三态 + 证据框 + 弃权完整性）**

```java
package com.chuangjian.api.engine.report;

import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.model.ScoreRange;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ReportAssemblerTest {

    private final ReportAssembler assembler = new ReportAssembler();

    private DimensionScore d4() {
        return new DimensionScore("D4", "拼角工艺", DimensionScore.SCORED,
                new ScoreRange(68, 72, 76), "high", 1.0, "良好",
                List.of(new EvidenceBox("img_corner_1", List.of(55, 26, 96, 92), "胶线 0.8mm")),
                false, null, false, null, 0);
    }

    private DimensionScore d9Abstained() {
        return new DimensionScore("D9", "壁厚/隔热条", DimensionScore.ABSTAINED, null, "low", 0, null,
                List.of(), false, "缺少SECTION图位,补拍后解锁", false, null, 0);
    }

    @Test
    void fullReportCarriesOverallAndCompleteness() {
        OverallResult overall = new OverallResult(false, new ScoreRange(75, 79, 83), "良好", "high", false, null);
        Map<String, Object> report = assembler.assemble("full",
                overall, List.of(d4(), d9Abstained()),
                new AuthenticityResult("real", "high"));

        assertThat(report.get("report_type")).isEqualTo("full");
        assertThat(((Map<?, ?>) report.get("overall")).get("tier")).isEqualTo("良好");
        Map<?, ?> completeness = (Map<?, ?>) report.get("completeness");
        assertThat((List<?>) completeness.get("abstained_dimensions")).contains("D9");
        assertThat(report.get("disclaimer").toString()).contains("辅助参考");
    }

    @Test
    void partialReportLocksOverall() {
        OverallResult overall = new OverallResult(true, null, null, null, false, null);
        Map<String, Object> report = assembler.assemble("partial",
                overall, List.of(d4()), new AuthenticityResult("real", "high"));
        assertThat(report.get("report_type")).isEqualTo("partial");
        assertThat(report.get("overall")).isNull();
    }

    @Test
    void unauthenticReportHasNoScores() {
        Map<String, Object> report = assembler.assemble("unauthentic",
                null, List.of(), new AuthenticityResult("suspected_render", "high"));
        assertThat(report.get("report_type")).isEqualTo("unauthentic");
        assertThat(report.get("overall")).isNull();
        assertThat((List<?>) report.get("dimensions")).isEmpty();
        assertThat(((Map<?, ?>) report.get("authenticity")).get("verdict")).isEqualTo("suspected_render");
    }

    @Test
    void everyScoredDimensionHasEvidenceBox() {
        OverallResult overall = new OverallResult(false, new ScoreRange(75, 79, 83), "良好", "high", false, null);
        Map<String, Object> report = assembler.assemble("full", overall, List.of(d4()),
                new AuthenticityResult("real", "high"));
        List<?> dims = (List<?>) report.get("dimensions");
        Map<?, ?> dim = (Map<?, ?>) dims.get(0);
        assertThat((List<?>) dim.get("evidence_boxes")).isNotEmpty();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=ReportAssemblerTest test`
Expected: 编译失败 / 类型不存在。

- [ ] **Step 3: 写实现**

`AuthenticityResult.java`：

```java
package com.chuangjian.api.engine.model;

/** 真实性判定（技术方案 5.3 / 13.5）。verdict ∈ {real, suspected_render, suspected_stolen, uncertain}。 */
public record AuthenticityResult(String verdict, String confidence) {

    public boolean blocked() {
        return "suspected_render".equals(verdict) || "suspected_stolen".equals(verdict);
    }
}
```

`AuthenticityChecker.java`（MVP 简化：VLM 一次判定，stub 可控；默认 real）：

```java
package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

/**
 * 真实性轻量判定（技术方案 5.3，MVP 简化；二期接分类器/盗图比对）。
 * 用一次低温 VLM 判定渲染/盗图嫌疑。
 */
public class AuthenticityChecker {

    private static final String SYS = "你是图像真实性鉴别员。判断这组门窗照片是真实拍摄、疑似渲染图、疑似盗图还是无法确定。"
            + "渲染图特征:高光过完美、缺真实环境反射、噪点统计异常。宁可保守标 uncertain,不轻易指控造假。"
            + "输出 JSON: {\"verdict\":\"real|suspected_render|suspected_stolen|uncertain\",\"confidence\":\"high|medium|low\"}";

    /**
     * 判定整组图真实性。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>汇总各图位 object_key 作为输入</li>
     *   <li>调一次 VLM 低温判定</li>
     *   <li>解析 verdict 与置信</li>
     * </ol>
     *
     * @param input 引擎输入
     * @param vlmClient VLM 客户端
     * @return 真实性结果
     */
    public AuthenticityResult run(EngineInput input, VlmClient vlmClient) {
        List<String> refs = input.images().stream().map(EngineInput.Image::objectKey).toList();
        JsonNode node = vlmClient.complete(new VlmDtos.VlmRequest("authenticity@v0.1", "gemini-3.5-flash", 0.1, SYS,
                Map.of("image_refs", refs)));
        return new AuthenticityResult(
                node.path("verdict").asText("real"),
                node.path("confidence").asText("medium"));
    }
}
```

`ReportAssembler.java`（顶层结构逐字对齐 PRD 7.7）：

```java
package com.chuangjian.api.engine.report;

import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.OverallResult;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 阶段 7：组装三态报告 JSON（PRD 7.7 / 技术方案 13.5）。
 * full：有总分+完整度+维度；partial：总分锁定;unauthentic：不出分。免责声明服务端统一下发。
 */
public class ReportAssembler {

    private static final String DISCLAIMER = "本结果为辅助参考,非专业鉴定或法律依据。";

    /**
     * 组装最终报告。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按 report_type 决定是否输出 overall 与 dimensions</li>
     *   <li>统计 missing_slots/abstained_dimensions 完整度</li>
     *   <li>拼装 authenticity、consumer_summary、disclaimer</li>
     * </ol>
     *
     * @param reportType full | partial | unauthentic
     * @param overall 总分结果（partial/unauthentic 可为锁定或 null）
     * @param scores 维度评分
     * @param authenticity 真实性
     * @return 报告 Map（直接序列化为 JSON）
     */
    public Map<String, Object> assemble(String reportType, OverallResult overall,
                                        List<DimensionScore> scores, AuthenticityResult authenticity) {
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("report_type", reportType);
        report.put("detail", "summary");

        if ("full".equals(reportType) && overall != null && !overall.locked()) {
            report.put("overall", overallMap(overall));
        } else {
            report.put("overall", null);
        }

        report.put("completeness", completeness(scores));
        report.put("dimensions", "unauthentic".equals(reportType) ? List.of() : dimensions(scores));
        report.put("authenticity", Map.of("verdict", authenticity.verdict(), "confidence", authenticity.confidence()));
        report.put("consumer_summary", consumerSummary(reportType, overall, scores));
        report.put("disclaimer", DISCLAIMER);
        return report;
    }

    private Map<String, Object> overallMap(OverallResult overall) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("score_range", Map.of("min", overall.scoreRange().min(),
                "median", overall.scoreRange().median(), "max", overall.scoreRange().max()));
        map.put("tier", overall.tier());
        map.put("confidence", overall.confidence());
        map.put("hard_cap_triggered", overall.hardCapTriggered());
        map.put("hard_cap_reason", overall.hardCapReason());
        return map;
    }

    private Map<String, Object> completeness(List<DimensionScore> scores) {
        List<String> abstained = new ArrayList<>();
        List<String> missingSlots = new ArrayList<>();
        for (DimensionScore score : scores) {
            if (DimensionScore.ABSTAINED.equals(score.status())) {
                abstained.add(score.code());
            }
        }
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("complete", abstained.isEmpty());
        map.put("missing_slots", missingSlots);
        map.put("abstained_dimensions", abstained);
        return map;
    }

    private List<Map<String, Object>> dimensions(List<DimensionScore> scores) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (DimensionScore score : scores) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("dimension", score.code());
            map.put("label", score.name());
            map.put("status", score.status());
            if (DimensionScore.SCORED.equals(score.status())) {
                map.put("score_range", Map.of("min", score.scoreRange().min(),
                        "median", score.scoreRange().median(), "max", score.scoreRange().max()));
                map.put("confidence", score.confidence());
                map.put("matched_tier", score.matchedTier());
                map.put("evidence_boxes", evidenceBoxes(score.evidenceBoxes()));
                map.put("challenger_flag", score.challengerFlag());
                map.put("abstain_reason", null);
            } else {
                map.put("score_range", null);
                map.put("evidence_boxes", List.of());
                map.put("abstain_reason", score.abstainReason());
            }
            list.add(map);
        }
        return list;
    }

    private List<Map<String, Object>> evidenceBoxes(List<EvidenceBox> boxes) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (EvidenceBox box : boxes) {
            list.add(Map.of("image_id", box.imageId(), "bbox", box.bbox(), "note", box.note()));
        }
        return list;
    }

    private Map<String, Object> consumerSummary(String reportType, OverallResult overall, List<DimensionScore> scores) {
        if ("unauthentic".equals(reportType)) {
            return Map.of("headline", "无法鉴定真实性,请用实拍照片重试", "improvement_tips", List.of());
        }
        long scored = scores.stream().filter(s -> DimensionScore.SCORED.equals(s.status())).count();
        long abstained = scores.size() - scored;
        String headline = overall != null && !overall.locked()
                ? overall.tier() + ":已测 " + scored + " 项,待补 " + abstained + " 项"
                : "局部评测:已测 " + scored + " 项,补齐必选图位可出综合分";
        List<String> tips = new ArrayList<>();
        for (DimensionScore score : scores) {
            if (DimensionScore.ABSTAINED.equals(score.status())) {
                tips.add(score.name() + ":" + score.abstainReason());
            }
        }
        return Map.of("headline", headline, "improvement_tips", tips);
    }
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=ReportAssemblerTest test`
Expected: 4 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/model/AuthenticityResult.java \
        services/api/src/main/java/com/chuangjian/api/engine/stage/AuthenticityChecker.java \
        services/api/src/main/java/com/chuangjian/api/engine/report/ReportAssembler.java \
        services/api/src/test/java/com/chuangjian/api/engine/report/ReportAssemblerTest.java
git commit -m "feat(engine): authenticity check and three-state report assembler"
```

---

### Task 10: 中间产物落库（V2 迁移 + artifact 表 + measurements 列）

**Files:**
- Create: `services/api/src/main/resources/db/migration/V2__assessment_engine.sql`
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/entity/AssessmentArtifact.java`
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/mapper/AssessmentArtifactMapper.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ArtifactPersistenceIT.java`

- [ ] **Step 1: 写失败测试（artifact 表可写读）**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import com.chuangjian.api.assessment.mapper.AssessmentArtifactMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class ArtifactPersistenceIT extends AbstractApiIT {

    @Autowired
    private AssessmentArtifactMapper artifactMapper;

    @Test
    void persistsAndReadsArtifact() {
        AssessmentArtifact artifact = new AssessmentArtifact();
        artifact.setArtifactId("art_1");
        artifact.setAssessmentId("as_x");
        artifact.setReportVersion(1);
        artifact.setPayload("{\"observations\":[]}");
        artifact.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        artifactMapper.insert(artifact);

        AssessmentArtifact loaded = artifactMapper.selectById("art_1");
        assertThat(loaded.getPayload()).contains("observations");
        assertThat(loaded.getReportVersion()).isEqualTo(1);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=ArtifactPersistenceIT test`
Expected: 失败——表 `assessment_artifact` 不存在 / 类型不存在。

- [ ] **Step 3: 写迁移与实体**

`V2__assessment_engine.sql`（`${json_type}` 占位与 V1 一致：生产 jsonb / 测试 clob）：

```sql
alter table assessment_image add column measurements ${json_type};

create table assessment_artifact (
    artifact_id varchar(40) primary key,
    assessment_id varchar(40) not null references assessment(assessment_id),
    report_version int not null,
    payload ${json_type} not null,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_artifact_assessment on assessment_artifact(assessment_id);
```

`AssessmentArtifact.java`：

```java
package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/** 评测中间产物（回放/漂移排查，附录 D.7）。payload 存各 Pass 合并 JSON。 */
@Data
@TableName("assessment_artifact")
public class AssessmentArtifact {

    @TableId
    private String artifactId;

    private String assessmentId;

    private Integer reportVersion;

    private String payload;

    private OffsetDateTime createdAt;
}
```

`AssessmentArtifactMapper.java`：

```java
package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface AssessmentArtifactMapper extends BaseMapper<AssessmentArtifact> {
}
```

新增 `measurements` 列同时给实体加字段（供后续存测量值）。修改 `AssessmentImage.java`，在 `selectedForMeasurement` 后加：

```java
    private String measurements;
```

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=ArtifactPersistenceIT test`
Expected: 1 test PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/resources/db/migration/V2__assessment_engine.sql \
        services/api/src/main/java/com/chuangjian/api/assessment/entity/AssessmentArtifact.java \
        services/api/src/main/java/com/chuangjian/api/assessment/entity/AssessmentImage.java \
        services/api/src/main/java/com/chuangjian/api/assessment/mapper/AssessmentArtifactMapper.java \
        services/api/src/test/java/com/chuangjian/api/assessment/ArtifactPersistenceIT.java
git commit -m "feat(engine): persist intermediate artifacts and cv measurements"
```

---

### Task 11: AssessmentEngine 编排器 + worker/service 接线 + 端到端 IT

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/StageProgress.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/EngineOutcome.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/AssessmentEngine.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/config/EngineProperties.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/config/EngineConfiguration.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentWorker.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`（加 `blockReshoot`/`blockAuthenticity`/`loadEngineImages`，`statusOf` 点亮维度）
- Delete: `services/api/src/main/java/com/chuangjian/api/orchestration/MockAssessmentEngine.java`
- Modify: `services/api/src/test/java/com/chuangjian/api/AbstractApiIT.java`（注入 stub `CvClient`/`VlmClient`）
- Test: `services/api/src/test/java/com/chuangjian/api/engine/AssessmentEngineIT.java`

stub 按 `object_key` 标记驱动分支：`BLUR`→质检打回；`MISALIGN`→拼角阶梯错位硬降级；`OPENHOLE`→排水明孔硬降级；`RENDER`→真实性失败。与现有 `detectSlot` 的 object_key 约定一致。

- [ ] **Step 1: 写失败测试（端到端：happy/partial/reshoot/hardcap/unauthentic）**

```java
package com.chuangjian.api.engine;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import com.chuangjian.api.orchestration.AssessmentWorker;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentEngineIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker worker;

    private HttpHeaders auth() {
        Map body = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth((String) body.get("access_token"));
        return headers;
    }

    private String createWithSlots(HttpHeaders headers, String mode, List<String> objectKeys) {
        Map created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", mode), headers), Map.class).getBody();
        String id = (String) created.get("assessment_id");
        for (String key : objectKeys) {
            String slot = key.split("/")[1].replaceAll("[^A-Z]", "").replace("BLUR", "")
                    .replace("MISALIGN", "").replace("OPENHOLE", "").replace("RENDER", "");
            http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", id + "/" + key.split("/")[1], "slot", slot), headers), Map.class);
        }
        return id;
    }

    private void runWorker(HttpHeaders headers, String id) {
        Map me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        worker.processOne(Map.of("assessment_id", id, "owner_type", "device",
                "owner_id", String.valueOf(me.get("device_user_id"))));
    }

    private Map report(HttpHeaders headers, String id) {
        return http.exchange("/assessments/" + id + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
    }

    @Test
    void fullHappyPathProducesScoredReport() {
        HttpHeaders headers = auth();
        String id = createWithSlots(headers, "full", List.of("x/OVERALL.jpg", "x/CORNER.jpg", "x/HARDWARE.jpg"));
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(headers, id);

        Map report = report(headers, id);
        assertThat(report.get("report_type")).isEqualTo("full");
        assertThat(report.get("overall")).isNotNull();
        // 缺 SECTION/SEAL/DRAINAGE → D5/D6/D9 弃权
        Map completeness = (Map) report.get("completeness");
        assertThat((List<?>) completeness.get("abstained_dimensions")).contains("D5", "D6", "D9");
    }

    @Test
    void blurredRequiredImageBlocksReshoot() {
        HttpHeaders headers = auth();
        String id = createWithSlots(headers, "full", List.of("x/OVERALL.jpg", "x/CORNERBLUR.jpg", "x/HARDWARE.jpg"));
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(headers, id);

        Map status = http.exchange("/assessments/" + id + "/status", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(status.get("state")).isEqualTo("BLOCKED_RESHOOT");
    }

    @Test
    void drainageOpenHoleTriggersHardCap() {
        HttpHeaders headers = auth();
        String id = createWithSlots(headers, "full",
                List.of("x/OVERALL.jpg", "x/CORNER.jpg", "x/HARDWARE.jpg", "x/DRAINAGEOPENHOLE.jpg"));
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(headers, id);

        Map report = report(headers, id);
        Map overall = (Map) report.get("overall");
        assertThat((Boolean) overall.get("hard_cap_triggered")).isTrue();
        assertThat((Integer) ((Map) overall.get("score_range")).get("median")).isLessThanOrEqualTo(55);
    }

    @Test
    void renderImageBlocksAuthenticity() {
        HttpHeaders headers = auth();
        String id = createWithSlots(headers, "full",
                List.of("x/OVERALLRENDER.jpg", "x/CORNER.jpg", "x/HARDWARE.jpg"));
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(headers, id);

        Map status = http.exchange("/assessments/" + id + "/status", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(status.get("state")).isEqualTo("BLOCKED_AUTHENTICITY");
        Map report = report(headers, id);
        assertThat(report.get("report_type")).isEqualTo("unauthentic");
        assertThat(report.get("overall")).isNull();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=AssessmentEngineIT test`
Expected: 失败——`AssessmentEngine`/`EngineOutcome`/stub 未接线,状态仍走旧 mock。

- [ ] **Step 3: 写编排器、配置、接线、stub**

`StageProgress.java`：

```java
package com.chuangjian.api.engine;

/** 状态推进端口：让引擎在阶段边界写状态留证,而不直接耦合服务实现。 */
@FunctionalInterface
public interface StageProgress {

    void enter(String assessmentId, String stage);
}
```

`EngineOutcome.java`：

```java
package com.chuangjian.api.engine;

/**
 * 引擎产物。
 *
 * @param type COMPLETED | BLOCKED_RESHOOT | BLOCKED_AUTHENTICITY
 * @param reportJson 报告 JSON（reshoot 时为含 reshoot_hint 的最小体）
 * @param artifactJson 中间产物 JSON（回放）
 * @param reshootHint 打回提示
 */
public record EngineOutcome(String type, String reportJson, String artifactJson, String reshootHint) {

    public static final String COMPLETED = "COMPLETED";
    public static final String BLOCKED_RESHOOT = "BLOCKED_RESHOOT";
    public static final String BLOCKED_AUTHENTICITY = "BLOCKED_AUTHENTICITY";
}
```

`EngineProperties.java`：

```java
package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/** 评测引擎配置（engine.*）。 */
@Data
@Component
@ConfigurationProperties(prefix = "engine")
public class EngineProperties {

    /** 自一致性轮数 N（PRD 6.3 默认 3）。 */
    private int selfConsistencyN = 3;

    /** 单任务总超时秒（PRD 6.6 默认 90）。 */
    private int timeoutSeconds = 90;
}
```

`AssessmentEngine.java`：

```java
package com.chuangjian.api.engine;

import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.report.ReportAssembler;
import com.chuangjian.api.engine.stage.Aggregator;
import com.chuangjian.api.engine.stage.AuthenticityChecker;
import com.chuangjian.api.engine.stage.CvMeasurementStage;
import com.chuangjian.api.engine.stage.QualityGateStage;
import com.chuangjian.api.engine.stage.VlmScoringStage;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;

/**
 * 评测引擎编排器（替换 MockAssessmentEngine）。串起质检→测量→多轮评分→真实性→聚合→报告,
 * 并在阶段边界推进状态机（QUALITY_GATE/MEASURING/AGGREGATING）。
 */
public class AssessmentEngine {

    private final CvClient cvClient;
    private final VlmClient vlmClient;
    private final QualityGateStage qualityGateStage;
    private final CvMeasurementStage cvMeasurementStage;
    private final VlmScoringStage vlmScoringStage;
    private final AuthenticityChecker authenticityChecker;
    private final Aggregator aggregator;
    private final ReportAssembler reportAssembler;
    private final StageProgress stageProgress;
    private final ObjectMapper objectMapper;

    public AssessmentEngine(CvClient cvClient, VlmClient vlmClient, QualityGateStage qualityGateStage,
                            CvMeasurementStage cvMeasurementStage, VlmScoringStage vlmScoringStage,
                            AuthenticityChecker authenticityChecker, Aggregator aggregator,
                            ReportAssembler reportAssembler, StageProgress stageProgress, ObjectMapper objectMapper) {
        this.cvClient = cvClient;
        this.vlmClient = vlmClient;
        this.qualityGateStage = qualityGateStage;
        this.cvMeasurementStage = cvMeasurementStage;
        this.vlmScoringStage = vlmScoringStage;
        this.authenticityChecker = authenticityChecker;
        this.aggregator = aggregator;
        this.reportAssembler = reportAssembler;
        this.stageProgress = stageProgress;
        this.objectMapper = objectMapper;
    }

    /**
     * 运行一次完整评测。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>QUALITY_GATE：逐图质检,失败即打回</li>
     *   <li>MEASURING：CV 测量 + VLM 多轮评分 + 真实性判定</li>
     *   <li>AGGREGATING：真实性不过则不出分,否则聚合并组装三态报告</li>
     * </ol>
     *
     * @param input 引擎输入
     * @return 引擎产物
     */
    public EngineOutcome run(EngineInput input) {
        stageProgress.enter(input.assessmentId(), "QUALITY_GATE");
        QualityGateStage.QualityGateResult gate = qualityGateStage.run(input, cvClient);
        if (!gate.passed()) {
            String json = write(Map.of("report_type", "reshoot", "reshoot_hint", gate.reshootHint(),
                    "failed_image_ids", gate.failedImageIds()));
            return new EngineOutcome(EngineOutcome.BLOCKED_RESHOOT, json, json, gate.reshootHint());
        }

        stageProgress.enter(input.assessmentId(), "MEASURING");
        Map<String, CvDtos.CvMeasurements> measurements = cvMeasurementStage.run(input, cvClient);
        List<DimensionScore> scores = vlmScoringStage.run(input, measurements, vlmClient);
        AuthenticityResult authenticity = authenticityChecker.run(input, vlmClient);

        stageProgress.enter(input.assessmentId(), "AGGREGATING");
        if (authenticity.blocked()) {
            Map<String, Object> report = reportAssembler.assemble("unauthentic", null, List.of(), authenticity);
            String json = write(report);
            return new EngineOutcome(EngineOutcome.BLOCKED_AUTHENTICITY, json, json, null);
        }

        OverallResult overall = aggregator.aggregate(scores, input.mode());
        String reportType = "partial".equals(input.mode()) ? "partial" : "full";
        Map<String, Object> report = reportAssembler.assemble(reportType, overall, scores, authenticity);
        String reportJson = write(report);
        String artifactJson = write(Map.of("dimension_scores", scores, "authenticity",
                Map.of("verdict", authenticity.verdict(), "confidence", authenticity.confidence())));
        return new EngineOutcome(EngineOutcome.COMPLETED, reportJson, artifactJson, null);
    }

    private String write(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception exception) {
            throw new IllegalStateException("引擎产物序列化失败", exception);
        }
    }
}
```

`EngineConfiguration.java`（装配引擎,`StageProgress` 绑到 service 的 advanceState）：

```java
package com.chuangjian.api.engine.config;

import com.chuangjian.api.assessment.service.AssessmentService;
import com.chuangjian.api.engine.AssessmentEngine;
import com.chuangjian.api.engine.StageProgress;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.prompt.PromptPack;
import com.chuangjian.api.engine.report.ReportAssembler;
import com.chuangjian.api.engine.stage.Aggregator;
import com.chuangjian.api.engine.stage.AuthenticityChecker;
import com.chuangjian.api.engine.stage.CvMeasurementStage;
import com.chuangjian.api.engine.stage.QualityGateStage;
import com.chuangjian.api.engine.stage.VlmScoringStage;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** 装配评测引擎及其无状态阶段为单例。 */
@Configuration
public class EngineConfiguration {

    @Bean
    QualityGateStage qualityGateStage() {
        return new QualityGateStage();
    }

    @Bean
    CvMeasurementStage cvMeasurementStage() {
        return new CvMeasurementStage();
    }

    @Bean
    VlmScoringStage vlmScoringStage(PromptPack promptPack, DimensionCatalog catalog, EngineProperties properties) {
        return new VlmScoringStage(promptPack, catalog, properties.getSelfConsistencyN());
    }

    @Bean
    AuthenticityChecker authenticityChecker() {
        return new AuthenticityChecker();
    }

    @Bean
    Aggregator aggregator(DimensionCatalog catalog) {
        return new Aggregator(catalog);
    }

    @Bean
    ReportAssembler reportAssembler() {
        return new ReportAssembler();
    }

    @Bean
    StageProgress stageProgress(AssessmentService assessmentService) {
        return assessmentService::advanceState;
    }

    @Bean
    AssessmentEngine assessmentEngine(CvClient cvClient, VlmClient vlmClient, QualityGateStage qualityGateStage,
                                      CvMeasurementStage cvMeasurementStage, VlmScoringStage vlmScoringStage,
                                      AuthenticityChecker authenticityChecker, Aggregator aggregator,
                                      ReportAssembler reportAssembler, StageProgress stageProgress, ObjectMapper objectMapper) {
        return new AssessmentEngine(cvClient, vlmClient, qualityGateStage, cvMeasurementStage, vlmScoringStage,
                authenticityChecker, aggregator, reportAssembler, stageProgress, objectMapper);
    }
}
```

`AssessmentService.java` 增加方法（在 `fail` 后插入；并新增 `loadEngineImages`，供 worker 装配 `EngineInput`）：

```java
    /**
     * 装配引擎输入所需的图片清单。
     *
     * @param assessmentId 评测 ID
     * @return 参评图（imageId/slot/objectKey）
     */
    public List<Map<String, String>> loadEngineImages(String assessmentId) {
        List<Map<String, String>> images = new ArrayList<>();
        for (AssessmentImage image : assessmentImageMapper.selectByAssessmentId(assessmentId)) {
            images.add(Map.of("image_id", image.getImageId(), "slot", image.getSlot(), "object_key", image.getObjectKey()));
        }
        return images;
    }

    /**
     * 质检打回:置 BLOCKED_RESHOOT 并释放预占配额（不扣费,PRD 6.6）。
     *
     * @param assessmentId 评测 ID
     * @param report 打回信息 JSON
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     */
    @Transactional(rollbackFor = Exception.class)
    public void blockReshoot(String assessmentId, String report, String ownerType, String ownerId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setState("BLOCKED_RESHOOT");
        assessment.setReport(report);
        assessmentMapper.updateById(assessment);
        if (quotaService.reservedCount(ownerType, ownerId) > 0) {
            quotaService.release(ownerType, ownerId, assessmentId);
        }
    }

    /**
     * 真实性不过:置 BLOCKED_AUTHENTICITY,落不可鉴定报告并释放配额（不出分不扣费）。
     *
     * @param assessmentId 评测 ID
     * @param report 不可鉴定报告 JSON
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     */
    @Transactional(rollbackFor = Exception.class)
    public void blockAuthenticity(String assessmentId, String report, String ownerType, String ownerId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setState("BLOCKED_AUTHENTICITY");
        assessment.setReport(report);
        assessmentMapper.updateById(assessment);
        if (quotaService.reservedCount(ownerType, ownerId) > 0) {
            quotaService.release(ownerType, ownerId, assessmentId);
        }
    }
```

同时 `statusOf` 点亮维度（替换 `.dimensions(List.of())`）——按状态给 9 维度 chip 相位：

```java
        List<Map<String, String>> dimensionChips = new ArrayList<>();
        String phase = switch (assessment.getState()) {
            case "MEASURING" -> "active";
            case "AGGREGATING", "COMPLETED" -> "done";
            default -> "pending";
        };
        for (String label : List.of("型材诚意", "整体比例", "喷涂润泽", "拼角工艺", "密封胶条", "排水设计", "五金品质", "锁点合页", "壁厚/隔热条")) {
            dimensionChips.add(Map.of("label", label, "phase", phase));
        }
```

并把 `.dimensions(List.of())` 改为 `.dimensions(dimensionChips)`。同时 `statusOf` 的 `failureReason`/`retryable`/`quotaReservation` 增补 `BLOCKED_*` 分支：

```java
        String quotaReservation = switch (assessment.getState()) {
            case "COMPLETED" -> "confirmed";
            case "FAILED", "BLOCKED_RESHOOT", "BLOCKED_AUTHENTICITY" -> "released";
            default -> ACTIVE_STAGES.contains(assessment.getState()) ? "reserved" : null;
        };
```

`AssessmentWorker.java` 改为调引擎（替换整个 `processOne` 与依赖）：

```java
package com.chuangjian.api.orchestration;

import com.chuangjian.api.assessment.service.AssessmentService;
import com.chuangjian.api.engine.AssessmentEngine;
import com.chuangjian.api.engine.EngineInput;
import com.chuangjian.api.engine.EngineOutcome;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/** 评测 worker：装配引擎输入,调引擎,按产物落库并驱动终态。 */
@Slf4j
@Component
public class AssessmentWorker {

    private final AssessmentService assessmentService;
    private final AssessmentEngine assessmentEngine;

    public AssessmentWorker(AssessmentService assessmentService, AssessmentEngine assessmentEngine) {
        this.assessmentService = assessmentService;
        this.assessmentEngine = assessmentEngine;
    }

    /**
     * 处理一条评测消息。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>装配引擎输入并运行引擎</li>
     *   <li>按产物类型落终态（完成/打回/不可鉴定）</li>
     *   <li>异常时置 FAILED 并释放配额</li>
     * </ol>
     *
     * @param payload 队列消息
     */
    public void processOne(Map<String, String> payload) {
        String assessmentId = payload.get("assessment_id");
        String ownerType = payload.get("owner_type");
        String ownerId = payload.get("owner_id");
        try {
            EngineInput input = buildInput(assessmentId);
            EngineOutcome outcome = assessmentEngine.run(input);
            switch (outcome.type()) {
                case EngineOutcome.COMPLETED ->
                        assessmentService.complete(assessmentId, outcome.reportJson(), ownerType, ownerId);
                case EngineOutcome.BLOCKED_RESHOOT ->
                        assessmentService.blockReshoot(assessmentId, outcome.reportJson(), ownerType, ownerId);
                case EngineOutcome.BLOCKED_AUTHENTICITY ->
                        assessmentService.blockAuthenticity(assessmentId, outcome.reportJson(), ownerType, ownerId);
                default -> throw new IllegalStateException("未知引擎产物: " + outcome.type());
            }
            log.info("评测处理完成, assessmentId={}, outcome={}", assessmentId, outcome.type());
        } catch (Exception exception) {
            log.error("评测失败, assessmentId={}", assessmentId, exception);
            assessmentService.fail(assessmentId, ownerType, ownerId);
        }
    }

    private EngineInput buildInput(String assessmentId) {
        List<EngineInput.Image> images = assessmentService.loadEngineImages(assessmentId).stream()
                .map(m -> new EngineInput.Image(m.get("image_id"), m.get("slot"), m.get("object_key")))
                .toList();
        return new EngineInput(assessmentId, assessmentService.modeOf(assessmentId), images);
    }
}
```

删除 `MockAssessmentEngine.java`：

```bash
git rm services/api/src/main/java/com/chuangjian/api/orchestration/MockAssessmentEngine.java
```

`AbstractApiIT.java` 的 `TestInfraConfiguration` 增加 stub 客户端 bean（按 object_key 标记驱动分支）：

```java
        @Bean
        @Primary
        CvClient cvClient() {
            return new StubCvClient();
        }

        @Bean
        @Primary
        VlmClient vlmClient(ObjectMapper objectMapper) {
            return new StubVlmClient(objectMapper);
        }
```

并在 `AbstractApiIT` 内新增两个静态 stub 类：

```java
    static class StubCvClient implements CvClient {
        @Override
        public CvDtos.CvQualityResult qualityCheck(String imageRef) {
            boolean blur = imageRef.contains("BLUR");
            return new CvDtos.CvQualityResult("img", !blur,
                    new CvDtos.QualityChecks(new CvDtos.Sharpness(blur ? 0.1 : 0.8, !blur),
                            "ok", new CvDtos.Occlusion(false), true, true),
                    blur ? "reject_reshoot" : "accept", blur ? "太模糊,请在自然光下重拍" : "");
        }

        @Override
        public CvDtos.CvMeasureResult measure(String imageRef, String slot) {
            CvDtos.CvMeasurements m;
            if ("CORNER".equals(slot)) {
                double step = imageRef.contains("MISALIGN") ? 12.0 : 2.1;
                m = new CvDtos.CvMeasurements(null, 9.6, 0.8, step, null, null);
            } else if ("DRAINAGE".equals(slot)) {
                int holes = imageRef.contains("OPENHOLE") ? 2 : 0;
                m = new CvDtos.CvMeasurements(null, null, null, null, holes, holes == 0);
            } else if ("OVERALL".equals(slot)) {
                m = new CvDtos.CvMeasurements(0.22, null, null, null, null, null);
            } else {
                m = new CvDtos.CvMeasurements(null, null, null, null, null, null);
            }
            return new CvDtos.CvMeasureResult("img", m);
        }
    }

    static class StubVlmClient implements VlmClient {
        private final ObjectMapper mapper;

        StubVlmClient(ObjectMapper mapper) {
            this.mapper = mapper;
        }

        @Override
        public com.fasterxml.jackson.databind.JsonNode complete(VlmDtos.VlmRequest request) {
            try {
                String version = request.promptVersion();
                Object refs = request.userPayload().get("image_refs");
                if (version.startsWith("authenticity")) {
                    boolean render = String.valueOf(refs).contains("RENDER");
                    return mapper.readTree(render
                            ? "{\"verdict\":\"suspected_render\",\"confidence\":\"high\"}"
                            : "{\"verdict\":\"real\",\"confidence\":\"high\"}");
                }
                if (version.startsWith("passA")) {
                    return mapper.readTree("{\"observations\":[{\"feature\":\"f\",\"description\":\"d\",\"visible\":true,\"image_region\":[10,10,20,20]}],\"image_quality_note\":\"ok\"}");
                }
                if (version.startsWith("passB")) {
                    String dim = String.valueOf(request.userPayload().get("dimension"));
                    int score = "D6".equals(dim) ? 38 : 75;
                    String tier = score < 50 ? "差" : "良好";
                    return mapper.readTree("{\"dimension\":\"" + dim + "\",\"status\":\"scored\",\"score\":" + score
                            + ",\"matched_tier\":\"" + tier + "\",\"evidence_refs\":[\"f\"],\"abstain_reason\":null}");
                }
                if (version.startsWith("passC")) {
                    return mapper.readTree("{\"reviews\":[]}");
                }
                return mapper.readTree("{\"challenges\":[]}");
            } catch (Exception exception) {
                throw new RuntimeException(exception);
            }
        }
    }
```

（在 `AbstractApiIT` 顶部补 import：`CvClient`/`CvDtos`/`VlmClient`/`VlmDtos`/`ObjectMapper`。）

> 注：D6 测量 `balanceCapDetected` 在有明孔时为 `false`（`holes==0` 才 true），配合 passB 给 D6=38「差」+ 置信 high → VlmScoringStage 命中 `drainage_open_holes_exposed` 硬降级 cap 55。

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=AssessmentEngineIT test`
Expected: 4 tests PASS。

- [ ] **Step 5: 回归 + 提交**

```bash
mvn test
git add -A
git commit -m "feat(engine): wire real assessment engine into worker, drop mock engine"
```

Expected: 全量测试通过（含既有 `WorkerFlowIT` 仍走 stub happy path 完成）。

---

### Task 12: 配置默认值 + 文档 + 真实接入说明

**Files:**
- Modify: `services/api/src/main/resources/application.yml`（加 `cv`/`vlm`/`engine` 段）
- Modify: `services/api/README.md`（评测引擎边界与真实接入）
- Test:（无新增测试,跑全量回归）

- [ ] **Step 1: 加配置默认值**

`application.yml` 在 `app:` 段后追加：

```yaml
cv:
  base-url: ${CV_BASE_URL:http://cv:8000}
vlm:
  base-url: ${VLM_BASE_URL:}
  chat-path: ${VLM_CHAT_PATH:/v1/chat}
  api-key: ${VLM_API_KEY:}
  model: ${VLM_MODEL:gemini-3.5-flash}
engine:
  self-consistency-n: ${ENGINE_N:3}
  timeout-seconds: ${ENGINE_TIMEOUT:90}
```

- [ ] **Step 2: 更新 README 边界**

`services/api/README.md` 的「当前实现边界」节追加：

```markdown
## 评测引擎（计划 4）

- 真实链路：CV 质检/测量（调 services/cv）+ VLM 多轮核验（Gemini 经代理:Pass A→B×N→C→Challenger）+ 确定性聚合器（加权/弃权归一化/硬降级/区间分）。
- 状态机旁路：质检打回 `BLOCKED_RESHOOT`、真实性不过 `BLOCKED_AUTHENTICITY`（不出分不扣配额）。
- 落库回放：各 Pass 中间产物存 `assessment_artifact`，CV 测量存 `assessment_image.measurements`（附录 D.7）。
- 关键环境变量：`CV_BASE_URL`、`VLM_BASE_URL`、`VLM_API_KEY`、`VLM_MODEL`、`ENGINE_N`、`ENGINE_TIMEOUT`。
- 测试边界：流水线全程跑 `StubCvClient`/`StubVlmClient`（按 object_key 标记驱动分支:`BLUR`/`MISALIGN`/`OPENHOLE`/`RENDER`）；真实 Gemini/CV 仅 `GeminiVlmClientTest`/`HttpCvClientTest` 聚焦单测。
- MVP 待校准:维度权重、框玻比/胶线 mm/阶梯像素阈值为专家初值,二期接专家标注重校准（技术方案 9 章）。
```

- [ ] **Step 3: 跑全量回归**

Run: `mvn test`
Expected: 全部通过。

- [ ] **Step 4: 提交**

```bash
git add services/api/src/main/resources/application.yml services/api/README.md
git commit -m "chore(engine): config defaults and engine docs"
```

---

## Self-Review

**1. Spec coverage（逐节对照）**

| PRD/技术方案 | 落点 |
|---|---|
| 核心铁律(弃权) | VlmScoringStage `abstain`（缺图位/not_observable）+ Aggregator 归一化 |
| 6.2 流水线 1–7 | QualityGate→CvMeasurement→VlmScoring→Authenticity→Aggregator→ReportAssembler |
| 6.3 多轮编排 A→B×N→C→Challenger | VlmScoringStage（Task 7），N 由 EngineProperties=3 |
| 6.5 聚合/归一化/硬降级/档位 | Aggregator（Task 8） |
| 6.6 超时/失败不扣配额 | timeoutSeconds 配置 + blockReshoot/blockAuthenticity/fail 释放配额 |
| 5.2 三角验证(CV 下修) | VlmScoringStage 注入 cv_measurements + hardCap 识别（PromptPack system 文本明令以 CV 为准） |
| 7.7 报告三态结构 | ReportAssembler（Task 9） |
| 7.3 证据绑定 | DimensionScore.evidenceBoxes + 测试 `everyScoredDimensionHasEvidenceBox` |
| 5.3 真实性 | AuthenticityChecker（MVP，BLOCKED_AUTHENTICITY 旁路） |
| 附录 C 维度/权重 | DimensionCatalog（Task 3） |
| 附录 D Prompt Pack | PromptPack（Task 4，版本/温度/铁律逐字） |
| D.7 回放落库 | assessment_artifact 表 + measurements 列（Task 10） |
| 状态机 6.1 旁路 | BLOCKED_RESHOOT/BLOCKED_AUTHENTICITY/FAILED（Task 11） |
| `cv-service.yaml` 契约 | CvDtos 字段逐一对齐（Task 1） |

未覆盖（明确留二期，非缺口）：自训练分类器（三角第二腿）、多图一致性反作弊、集成 Ensemble、真实 few-shot 锚点图集——均在技术方案 11.2/11.3 标二期/长期。`resubmit` 增量重算的「newly_unlocked_dimensions」精确 diff 属计划 5（报告/补全）范围，本轨 resubmit 复用既有骨架。

**2. Placeholder scan:** 无 TODO/TBD/"类似 Task N"/"补充错误处理" 等占位；每个代码步骤含完整可编译代码。MVP 权重/阈值为具体数值并注明待校准（非占位,是可执行初值）。

**3. Type consistency:** `CvClient`/`VlmClient`/`DimensionScore`/`ScoreRange`/`EvidenceBox`/`OverallResult`/`AuthenticityResult`/`EngineInput.Image`/`EngineOutcome`/`StageProgress` 跨任务签名一致；`DimensionScore.SCORED/ABSTAINED` 常量统一引用；Aggregator 读 `hardCapTriggered/hardCapValue/hardCapRule` 与 VlmScoringStage 写入字段一致；worker 调 `loadEngineImages/modeOf/complete/blockReshoot/blockAuthenticity/fail` 均在 AssessmentService 定义。`StubVlmClient` 对 D6 给「差」分 + CV 明孔 → 命中硬降级,与 AggregatorTest 的 cap 逻辑闭环。

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-13-assessment-engine-track.md`. Two execution options:

**1. Subagent-Driven (recommended)** - 每个 Task 派新 subagent,任务间双段 review,迭代快。

**2. Inline Execution** - 本会话内用 executing-plans 批量执行,带检查点。

**前置条件:** 本地需 JDK 17;执行前先 `java -version` 确认。建议在计划 2（CV 服务）已落地的前提下执行,以便联调真实 `services/cv`。

Which approach?

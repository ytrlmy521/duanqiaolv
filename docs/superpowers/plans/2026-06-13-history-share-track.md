# 历史管理与报告分享轨（计划 5A）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 补齐窗鉴后端「历史与补全」能力域剩余的 5 个端点——历史列表、聚合统计、重命名、删除（联动隐私清理）、报告分享凭证。

**Architecture:** 历史读取链路（list/stats）在 Java 内存层解析 `report` JSON 提取 `report_type/tier/score`，因为测试用 H2 把 `report` 存为 `clob`，不能依赖 PostgreSQL 的 jsonb 操作符；消费者历史量级小，采用「全量拉取 owner 记录 → 内存筛选 → keyset 分页」。归属校验抽成独立 `AssessmentOwnership` 组件供新 service 复用，既有 `AssessmentService` 不改动以降低回归风险。分享凭证落库到新增 `report_share` 表（V4 迁移），删除评测时联动清理图片、中间产物与分享行。

**Tech Stack:** Java 17 + Spring Boot 3.3 + MyBatis-Plus + Flyway + H2(测试)/PostgreSQL(生产) + JUnit 5 + AssertJ + TestRestTemplate。

**契约真相源：** `contracts/openapi.yaml`
- `GET /assessments`（listAssessments，tier 筛选 + cursor 分页 → `AssessmentListItem[]` + `next_cursor`，L808-836）
- `GET /assessments:stats`（getAssessmentStats → `AssessmentStats`，L1012-1024）
- `PATCH /assessments/{id}`（renameAssessment → `Assessment`，L982-1002）
- `DELETE /assessments/{id}`（deleteAssessment → 204，联动隐私清理，L1003-1011）
- `POST /assessments/{id}/report:share`（shareReport → `ReportShare`，L1174-1188）

**PRD 业务口径：** `窗鉴-PRD-功能需求文档.md` §8.1 / §8.6 / §7.7
- 列表项 `{label, tier, score, date, imgs}`，倒序，档位筛选（全部/卓越/良好/一般/较差）
- 统计：已检测窗数 / 平均评分 / 待补拍项数
- 删除语义：删记录 + 关联图片 + 中间产物 + 使分享链接失效
- 分享：`{share_id, share_url, expires_at, permission=public_readonly}`

---

## 文件结构

**新建：**
- `services/api/src/main/resources/db/migration/V4__history_share.sql` — `report_share` 表
- `assessment/entity/ReportShare.java` — 分享凭证实体
- `assessment/mapper/ReportShareMapper.java` — 分享 mapper
- `assessment/dto/AssessmentListItemVO.java` — 列表项
- `assessment/dto/AssessmentListPageVO.java` — 列表分页响应（items + next_cursor）
- `assessment/dto/AssessmentStatsVO.java` — 统计响应
- `assessment/dto/ReportShareVO.java` — 分享响应
- `assessment/dto/RenameAssessmentRequest.java` — 重命名请求体
- `assessment/service/AssessmentOwnership.java` — 归属校验组件（供新 service 复用）
- `assessment/service/ReportSummaryExtractor.java` — 从 report JSON 提取 report_type/tier/score
- `assessment/service/AssessmentHistoryService.java` — list / stats / rename / delete
- `assessment/service/ReportShareService.java` — 报告分享

**修改：**
- `assessment/mapper/AssessmentMapper.java` — 加 `selectAllByOwner`
- `common/AppProperties.java` — 加 `shareBaseUrl` / `shareTtlDays`
- `assessment/controller/AssessmentController.java` — 加 5 个端点

**测试：**
- `assessment/ReportSummaryExtractorTest.java` — 单元
- `assessment/AssessmentHistoryIT.java` — 列表分页 + tier 筛选 + 统计 + 重命名
- `assessment/AssessmentDeleteIT.java` — 删除联动清理
- `assessment/ReportShareIT.java` — 分享生成 + 报告未就绪 404 + 删除后失效

---

## Task 1: 报告摘要提取器与归属校验组件

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/ReportSummaryExtractor.java`
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentOwnership.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ReportSummaryExtractorTest.java`

- [ ] **Step 1: 写失败测试 `ReportSummaryExtractorTest`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.service.ReportSummaryExtractor;
import com.chuangjian.api.assessment.service.ReportSummaryExtractor.Summary;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReportSummaryExtractorTest {

    private final ReportSummaryExtractor extractor = new ReportSummaryExtractor(new ObjectMapper());

    @Test
    void fullReportYieldsTierAndScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"full","overall":{"tier":"良好","score_range":{"min":75,"median":79,"max":83}}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("full");
        assertThat(summary.tier()).isEqualTo("良好");
        assertThat(summary.score()).isEqualTo(79);
    }

    @Test
    void partialReportHasNoOverallScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"partial","overall":{}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void nullReportDefaultsToPartial() {
        Assessment assessment = new Assessment();
        assessment.setReport(null);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void unauthenticReportKeepsTypeWithoutScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"unauthentic","overall":{}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("unauthentic");
        assertThat(summary.score()).isNull();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=ReportSummaryExtractorTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，编译错误「找不到符号 ReportSummaryExtractor」

- [ ] **Step 3: 实现 `ReportSummaryExtractor`**

```java
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.entity.Assessment;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 报告摘要提取器。
 *
 * <p>从评测的 report JSON 文本中解析历史列表与统计所需的三元组，
 * 因测试库 H2 将 report 存为 clob 文本，统一在 Java 内存层解析而非 SQL jsonb。
 */
@Slf4j
@Component
public class ReportSummaryExtractor {

    private static final String DEFAULT_TYPE = "partial";

    private final ObjectMapper objectMapper;

    public ReportSummaryExtractor(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * 从评测报告中提取展示摘要。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>report 为空时按未出报告处理，归一化为 partial</li>
     *   <li>解析 report_type，缺失时回落 partial</li>
     *   <li>仅当 overall.score_range 存在时提取 tier 与 median 分</li>
     * </ol>
     *
     * @param assessment 评测记录
     * @return 报告摘要
     */
    public Summary extract(Assessment assessment) {
        String report = assessment.getReport();
        if (report == null || report.isBlank()) {
            return new Summary(DEFAULT_TYPE, null, null);
        }
        try {
            JsonNode root = objectMapper.readTree(report);
            String reportType = root.path("report_type").asText(DEFAULT_TYPE);
            JsonNode overall = root.path("overall");
            String tier = overall.path("tier").isMissingNode() || overall.path("tier").isNull()
                    ? null
                    : overall.path("tier").asText();
            JsonNode median = overall.path("score_range").path("median");
            Integer score = median.isMissingNode() || median.isNull() ? null : median.asInt();
            return new Summary(reportType, tier, score);
        } catch (Exception exception) {
            log.warn("报告摘要解析失败, assessmentId={}", assessment.getAssessmentId(), exception);
            return new Summary(DEFAULT_TYPE, null, null);
        }
    }

    /**
     * 报告展示摘要三元组。
     *
     * @param reportType 报告三态：full / partial / unauthentic
     * @param tier 档位（卓越/良好/一般/较差），无综合分时为 null
     * @param score 综合中位分，无综合分时为 null
     */
    public record Summary(String reportType, String tier, Integer score) {
    }
}
```

- [ ] **Step 4: 实现 `AssessmentOwnership`（本任务不单测，供后续任务复用）**

```java
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import org.springframework.stereotype.Component;

/**
 * 评测归属校验组件。
 *
 * <p>统一封装「记录存在 + 属于当前主体」校验，供历史管理与分享服务复用，
 * 避免在多个 service 内重复 owner 比对逻辑。
 */
@Component
public class AssessmentOwnership {

    private final AssessmentMapper assessmentMapper;

    public AssessmentOwnership(AssessmentMapper assessmentMapper) {
        this.assessmentMapper = assessmentMapper;
    }

    /**
     * 加载并校验当前主体拥有的评测。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按 ID 加载评测，不存在抛 NOT_FOUND</li>
     *   <li>比对 owner_type 与 owner_id</li>
     *   <li>归属不符抛 FORBIDDEN，否则返回实体</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 归属校验通过的评测
     */
    public Assessment require(AuthContext authContext, String assessmentId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        if (assessment == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        if (!assessment.getOwnerType().equals(authContext.subjectType())
                || !assessment.getOwnerId().equals(authContext.subjectId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return assessment;
    }
}
```

- [ ] **Step 5: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=ReportSummaryExtractorTest -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 4, Failures: 0）

- [ ] **Step 6: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/ReportSummaryExtractor.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentOwnership.java \
        services/api/src/test/java/com/chuangjian/api/assessment/ReportSummaryExtractorTest.java
git commit -m "feat(history): 报告摘要提取器与归属校验组件"
```

---

## Task 2: 历史列表 `GET /assessments`

**Files:**
- Create: `assessment/dto/AssessmentListItemVO.java`
- Create: `assessment/dto/AssessmentListPageVO.java`
- Create: `assessment/service/AssessmentHistoryService.java`
- Modify: `assessment/mapper/AssessmentMapper.java`
- Modify: `assessment/controller/AssessmentController.java`
- Test: `assessment/AssessmentHistoryIT.java`

- [ ] **Step 1: 写失败测试 `AssessmentHistoryIT`（列表分页 + tier 筛选）**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.BeforeEach;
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

class AssessmentHistoryIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders headers;

    @BeforeEach
    void login() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));
    }

    private String createAssessment(String label) {
        Map<?, ?> created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", label), headers), Map.class).getBody();
        return String.valueOf(created.get("assessment_id"));
    }

    @Test
    void listReturnsOwnedAssessmentsNewestFirst() {
        createAssessment("客厅主窗");
        createAssessment("次卧固定窗");

        ResponseEntity<Map> response = http.exchange("/assessments", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        List<?> items = (List<?>) response.getBody().get("items");
        assertThat(items).hasSize(2);
        Map<?, ?> first = (Map<?, ?>) items.get(0);
        assertThat(first.get("label")).isEqualTo("次卧固定窗");
        assertThat(first.get("report_type")).isEqualTo("partial");
        assertThat(first).containsKey("imgs");
        assertThat(response.getBody().get("next_cursor")).isNull();
    }

    @Test
    void listPaginatesWithCursor() {
        for (int i = 0; i < 3; i++) {
            createAssessment("窗-" + i);
        }

        ResponseEntity<Map> firstPage = http.exchange("/assessments?limit=2", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);
        List<?> firstItems = (List<?>) firstPage.getBody().get("items");
        assertThat(firstItems).hasSize(2);
        String cursor = String.valueOf(firstPage.getBody().get("next_cursor"));
        assertThat(cursor).isNotEqualTo("null");

        ResponseEntity<Map> secondPage = http.exchange("/assessments?limit=2&cursor=" + cursor,
                HttpMethod.GET, new HttpEntity<>(headers), Map.class);
        List<?> secondItems = (List<?>) secondPage.getBody().get("items");
        assertThat(secondItems).hasSize(1);
        assertThat(secondPage.getBody().get("next_cursor")).isNull();
    }

    @Test
    void listFiltersByTier() {
        createAssessment("无报告窗");

        ResponseEntity<Map> response = http.exchange("/assessments?tier=" +
                        java.net.URLEncoder.encode("良好", java.nio.charset.StandardCharsets.UTF_8),
                HttpMethod.GET, new HttpEntity<>(headers), Map.class);

        List<?> items = (List<?>) response.getBody().get("items");
        assertThat(items).isEmpty();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，404 或 items 不存在（端点未实现）

- [ ] **Step 3: 创建 `AssessmentListItemVO`**

```java
package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

import java.time.OffsetDateTime;

/**
 * 历史列表项视图。对应契约 AssessmentListItem。
 */
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public record AssessmentListItemVO(
        @JsonProperty("assessment_id") String assessmentId,
        @JsonProperty("label") String label,
        @JsonProperty("report_type") String reportType,
        @JsonProperty("tier") String tier,
        @JsonProperty("score") Integer score,
        @JsonProperty("date") OffsetDateTime date,
        @JsonProperty("imgs") Integer imgs
) {
}
```

- [ ] **Step 4: 创建 `AssessmentListPageVO`**

```java
package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * 历史列表分页响应。对应契约 listAssessments 200 响应体。
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record AssessmentListPageVO(
        @JsonProperty("items") List<AssessmentListItemVO> items,
        @JsonProperty("next_cursor") String nextCursor
) {
}
```

- [ ] **Step 5: 在 `AssessmentMapper` 加 `selectAllByOwner`**

在 `AssessmentMapper` 接口内、`selectRecentByOwner` 方法之后追加：

```java
    @Select("""
            select assessment_id, owner_type, owner_id, mode, state, label, report_version, report, created_at, completed_at
            from assessment
            where owner_type = #{ownerType} and owner_id = #{ownerId}
            order by created_at desc, assessment_id desc
            """)
    List<Assessment> selectAllByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);
```

- [ ] **Step 6: 创建 `AssessmentHistoryService`（含 list 与 cursor 分页）**

```java
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.AssessmentListItemVO;
import com.chuangjian.api.assessment.dto.AssessmentListPageVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.common.AuthContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

/**
 * 历史管理服务。
 *
 * <p>承载历史列表、聚合统计、重命名与删除清理。列表读取在内存层解析 report JSON
 * 以兼容 H2/PostgreSQL 差异，消费者历史量级小，采用全量拉取 + 内存筛选分页。
 */
@Slf4j
@Service
public class AssessmentHistoryService {

    private final AssessmentMapper assessmentMapper;
    private final AssessmentImageMapper assessmentImageMapper;
    private final ReportSummaryExtractor summaryExtractor;

    public AssessmentHistoryService(
            AssessmentMapper assessmentMapper,
            AssessmentImageMapper assessmentImageMapper,
            ReportSummaryExtractor summaryExtractor
    ) {
        this.assessmentMapper = assessmentMapper;
        this.assessmentImageMapper = assessmentImageMapper;
        this.summaryExtractor = summaryExtractor;
    }

    /**
     * 查询当前主体历史列表。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>全量拉取 owner 名下评测并解析报告摘要</li>
     *   <li>按 tier 过滤后保持倒序</li>
     *   <li>按游标定位起点并截取一页，计算 next_cursor</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param tier 档位筛选，可为 null 表示全部
     * @param cursor 游标，可为 null 表示首页
     * @param limit 每页条数
     * @return 列表分页响应
     */
    public AssessmentListPageVO list(AuthContext authContext, String tier, String cursor, int limit) {
        List<Assessment> all = assessmentMapper.selectAllByOwner(authContext.subjectType(), authContext.subjectId());
        List<AssessmentListItemVO> filtered = new ArrayList<>();
        for (Assessment assessment : all) {
            ReportSummaryExtractor.Summary summary = summaryExtractor.extract(assessment);
            if (tier != null && !tier.isBlank() && !tier.equals(summary.tier())) {
                continue;
            }
            filtered.add(AssessmentListItemVO.builder()
                    .assessmentId(assessment.getAssessmentId())
                    .label(assessment.getLabel())
                    .reportType(summary.reportType())
                    .tier(summary.tier())
                    .score(summary.score())
                    .date(assessment.getCreatedAt())
                    .imgs(assessmentImageMapper.countByAssessmentId(assessment.getAssessmentId()))
                    .build());
        }

        int start = cursor == null || cursor.isBlank() ? 0 : indexAfter(filtered, decodeCursor(cursor));
        int end = Math.min(start + limit, filtered.size());
        List<AssessmentListItemVO> page = new ArrayList<>(filtered.subList(start, end));
        String nextCursor = end < filtered.size() ? encodeCursor(page.get(page.size() - 1)) : null;
        return new AssessmentListPageVO(page, nextCursor);
    }

    /** 游标载荷：created_at 毫秒 + assessment_id，用于 keyset 分页的稳定 tiebreak。 */
    private record Cursor(long millis, String assessmentId) {
    }

    private int indexAfter(List<AssessmentListItemVO> items, Cursor cursor) {
        for (int i = 0; i < items.size(); i++) {
            long millis = items.get(i).date().toInstant().toEpochMilli();
            String id = items.get(i).assessmentId();
            if (millis < cursor.millis() || (millis == cursor.millis() && id.compareTo(cursor.assessmentId()) < 0)) {
                return i;
            }
        }
        return items.size();
    }

    private String encodeCursor(AssessmentListItemVO item) {
        String raw = item.date().toInstant().toEpochMilli() + ":" + item.assessmentId();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    private Cursor decodeCursor(String cursor) {
        String raw = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8);
        int sep = raw.indexOf(':');
        return new Cursor(Long.parseLong(raw.substring(0, sep)), raw.substring(sep + 1));
    }
}
```

- [ ] **Step 7: 在 `AssessmentController` 注入历史服务并加列表端点**

构造器改为注入两个 service（为后续任务一次到位）：

```java
    private final AssessmentService assessmentService;
    private final AssessmentHistoryService historyService;

    public AssessmentController(AssessmentService assessmentService, AssessmentHistoryService historyService) {
        this.assessmentService = assessmentService;
        this.historyService = historyService;
    }
```

补充 import：

```java
import com.chuangjian.api.assessment.dto.AssessmentListPageVO;
import com.chuangjian.api.assessment.service.AssessmentHistoryService;
```

新增列表端点（放在 `create` 方法之前）：

```java
    /**
     * 查询历史列表。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>按 tier 与游标分页查询</li>
     *   <li>返回列表项与下一页游标</li>
     * </ol>
     *
     * @param tier 档位筛选
     * @param cursor 游标
     * @param limit 每页条数
     * @param request HTTP 请求
     * @return 列表分页响应
     */
    @GetMapping("/assessments")
    public AssessmentListPageVO list(
            @RequestParam(value = "tier", required = false) String tier,
            @RequestParam(value = "cursor", required = false) String cursor,
            @RequestParam(value = "limit", required = false, defaultValue = "20") int limit,
            HttpServletRequest request) {
        return historyService.list(CurrentSubject.require(request), tier, cursor, limit);
    }
```

- [ ] **Step 8: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 3, Failures: 0）

- [ ] **Step 9: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/dto/AssessmentListItemVO.java \
        services/api/src/main/java/com/chuangjian/api/assessment/dto/AssessmentListPageVO.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentHistoryService.java \
        services/api/src/main/java/com/chuangjian/api/assessment/mapper/AssessmentMapper.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/AssessmentHistoryIT.java
git commit -m "feat(history): 历史列表端点 GET /assessments（tier 筛选 + 游标分页）"
```

---

## Task 3: 聚合统计 `GET /assessments:stats`

**Files:**
- Create: `assessment/dto/AssessmentStatsVO.java`
- Modify: `assessment/service/AssessmentHistoryService.java`
- Modify: `assessment/controller/AssessmentController.java`
- Test: `assessment/AssessmentHistoryIT.java`（追加用例）

- [ ] **Step 1: 在 `AssessmentHistoryIT` 追加统计失败测试**

```java
    @Test
    void statsAggregatesTotalAndPendingReshoot() {
        createAssessment("窗A");
        createAssessment("窗B");

        ResponseEntity<Map> response = http.exchange("/assessments:stats", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<?, ?> body = response.getBody();
        assertThat(body.get("total")).isEqualTo(2);
        // 两条均无综合分 → avg_score 为 null，均为 partial → pending_reshoot=2
        assertThat(body.get("avg_score")).isNull();
        assertThat(body.get("pending_reshoot")).isEqualTo(2);
    }
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT#statsAggregatesTotalAndPendingReshoot -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，404（端点未实现）

- [ ] **Step 3: 创建 `AssessmentStatsVO`**

```java
package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * 历史聚合统计响应。对应契约 AssessmentStats。
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record AssessmentStatsVO(
        @JsonProperty("total") int total,
        @JsonProperty("avg_score") Integer avgScore,
        @JsonProperty("pending_reshoot") int pendingReshoot
) {
}
```

- [ ] **Step 4: 在 `AssessmentHistoryService` 加 `stats` 方法**

补充 import：

```java
import com.chuangjian.api.assessment.dto.AssessmentStatsVO;
```

新增方法：

```java
    /**
     * 聚合当前主体历史统计。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>全量拉取 owner 名下评测并解析报告摘要</li>
     *   <li>累计总数、综合分均值与待补拍（partial）数</li>
     *   <li>无任何综合分时 avg_score 返回 null</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @return 聚合统计
     */
    public AssessmentStatsVO stats(AuthContext authContext) {
        List<Assessment> all = assessmentMapper.selectAllByOwner(authContext.subjectType(), authContext.subjectId());
        int total = all.size();
        int pendingReshoot = 0;
        long scoreSum = 0;
        int scoreCount = 0;
        for (Assessment assessment : all) {
            ReportSummaryExtractor.Summary summary = summaryExtractor.extract(assessment);
            if ("partial".equals(summary.reportType())) {
                pendingReshoot++;
            }
            if (summary.score() != null) {
                scoreSum += summary.score();
                scoreCount++;
            }
        }
        Integer avgScore = scoreCount == 0 ? null : Math.round((float) scoreSum / scoreCount);
        return new AssessmentStatsVO(total, avgScore, pendingReshoot);
    }
```

- [ ] **Step 5: 在 `AssessmentController` 加统计端点**

补充 import：

```java
import com.chuangjian.api.assessment.dto.AssessmentStatsVO;
```

新增端点（放在 list 端点之后）：

```java
    /**
     * 历史聚合统计。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>统计总数、平均分与待补拍数</li>
     *   <li>返回顶部统计条所需摘要</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @return 聚合统计
     */
    @GetMapping("/assessments:stats")
    public AssessmentStatsVO stats(HttpServletRequest request) {
        return historyService.stats(CurrentSubject.require(request));
    }
```

> **注意：** Spring 路径里冒号合法，但需确认无 PathPattern 解析问题。既有 `/images:detect-slot`、`/assessments/{id}/report:share` 已在用同款冒号路径，沿用即可。

- [ ] **Step 6: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 4, Failures: 0）

- [ ] **Step 7: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/dto/AssessmentStatsVO.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentHistoryService.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/AssessmentHistoryIT.java
git commit -m "feat(history): 聚合统计端点 GET /assessments:stats"
```

---

## Task 4: 重命名 `PATCH /assessments/{id}`

**Files:**
- Create: `assessment/dto/RenameAssessmentRequest.java`
- Modify: `assessment/service/AssessmentHistoryService.java`
- Modify: `assessment/controller/AssessmentController.java`
- Test: `assessment/AssessmentHistoryIT.java`（追加用例）

- [ ] **Step 1: 在 `AssessmentHistoryIT` 追加重命名失败测试**

```java
    @Test
    void renameUpdatesLabel() {
        String id = createAssessment("旧名");

        ResponseEntity<Map> response = http.exchange("/assessments/" + id, HttpMethod.PATCH,
                new HttpEntity<>(Map.of("label", "新名"), headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("label")).isEqualTo("新名");

        Map<?, ?> reloaded = http.exchange("/assessments/" + id, HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(reloaded.get("label")).isEqualTo("新名");
    }

    @Test
    void renameForeignAssessmentIsForbidden() {
        String id = createAssessment("我的窗");

        Map<?, ?> other = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders otherHeaders = new HttpHeaders();
        otherHeaders.setBearerAuth(String.valueOf(other.get("access_token")));

        ResponseEntity<Map> response = http.exchange("/assessments/" + id, HttpMethod.PATCH,
                new HttpEntity<>(Map.of("label", "篡改"), otherHeaders), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
```

> 注：`TestRestTemplate` 默认基于 `SimpleClientHttpRequestFactory`，对 PATCH 支持受限。`AbstractApiIT` 若未配置则需让测试用 HttpComponents。先运行 Step 2，若 PATCH 抛 `I/O error: Invalid HTTP method`，在 Step 3 末尾按说明配置。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT#renameUpdatesLabel -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL（端点未实现，或 PATCH 方法不被支持）

- [ ] **Step 3: 创建 `RenameAssessmentRequest`**

```java
package com.chuangjian.api.assessment.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 重命名评测请求体。
 */
@Data
public class RenameAssessmentRequest {

    @NotBlank
    private String label;
}
```

- [ ] **Step 4: 在 `AssessmentHistoryService` 加 `rename`（复用归属校验与既有详情读取）**

构造器注入 `AssessmentOwnership` 与 `AssessmentService`（用于返回完整 AssessmentVO，复用 collectProgress 构建）。补充字段与 import：

```java
import com.chuangjian.api.assessment.dto.AssessmentVO;
import org.springframework.transaction.annotation.Transactional;
```

构造器追加两个依赖：

```java
    private final AssessmentOwnership ownership;
    private final AssessmentService assessmentService;
```

（在构造器参数与赋值中相应加入 `AssessmentOwnership ownership, AssessmentService assessmentService`。）

新增方法：

```java
    /**
     * 重命名评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属于当前主体</li>
     *   <li>更新展示名称并落库</li>
     *   <li>复用详情查询返回最新评测视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @param label 新名称
     * @return 评测详情
     */
    @Transactional(rollbackFor = Exception.class)
    public AssessmentVO rename(AuthContext authContext, String assessmentId, String label) {
        Assessment assessment = ownership.require(authContext, assessmentId);
        assessment.setLabel(label);
        assessmentMapper.updateById(assessment);
        return assessmentService.get(authContext, assessmentId);
    }
```

> **依赖方向说明：** `AssessmentHistoryService → AssessmentService` 单向依赖，`AssessmentService` 不反向依赖历史服务，无循环。

- [ ] **Step 5: 在 `AssessmentController` 加重命名端点**

补充 import：

```java
import com.chuangjian.api.assessment.dto.RenameAssessmentRequest;
```

新增端点：

```java
    /**
     * 重命名评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验请求体并更新名称</li>
     *   <li>返回更新后的评测详情</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param renameRequest 重命名请求
     * @param request HTTP 请求
     * @return 评测详情
     */
    @PatchMapping("/assessments/{id}")
    public AssessmentVO rename(
            @PathVariable("id") String id,
            @Valid @RequestBody RenameAssessmentRequest renameRequest,
            HttpServletRequest request) {
        return historyService.rename(CurrentSubject.require(request), id, renameRequest.getLabel());
    }
```

- [ ] **Step 6: 若 PATCH 报方法不支持，配置测试用 HttpComponents 客户端**

仅当 Step 2/后续运行出现 `Invalid HTTP method: PATCH` 时执行。在 `AssessmentHistoryIT` 顶部 `login()` 内将客户端工厂替换为支持 PATCH 的实现：

```java
    @BeforeEach
    void login() {
        http.getRestTemplate().setRequestFactory(
                new org.springframework.http.client.HttpComponentsClientHttpRequestFactory());
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));
    }
```

`httpclient5` 已随 Spring Boot 3.3 test 依赖间接引入；若编译缺类，在 `pom.xml` 的 test 作用域加 `org.apache.httpcomponents.client5:httpclient5`。

- [ ] **Step 7: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentHistoryIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 6, Failures: 0）

- [ ] **Step 8: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/dto/RenameAssessmentRequest.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentHistoryService.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/AssessmentHistoryIT.java
git commit -m "feat(history): 重命名端点 PATCH /assessments/{id}"
```

---

## Task 5: 报告分享 `POST /assessments/{id}/report:share`

**Files:**
- Create: `services/api/src/main/resources/db/migration/V4__history_share.sql`
- Create: `assessment/entity/ReportShare.java`
- Create: `assessment/mapper/ReportShareMapper.java`
- Create: `assessment/dto/ReportShareVO.java`
- Create: `assessment/service/ReportShareService.java`
- Modify: `common/AppProperties.java`
- Modify: `assessment/controller/AssessmentController.java`
- Test: `assessment/ReportShareIT.java`

- [ ] **Step 1: 写失败测试 `ReportShareIT`**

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

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ReportShareIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private com.chuangjian.api.assessment.mapper.AssessmentMapper assessmentMapper;

    private HttpHeaders headers;

    private String anon() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));
        return String.valueOf(anon.get("access_token"));
    }

    private String createAssessment() {
        return String.valueOf(http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", "窗"), headers), Map.class)
                .getBody().get("assessment_id"));
    }

    @Test
    void shareRequiresReadyReport() {
        anon();
        String id = createAssessment();

        ResponseEntity<Map> response = http.exchange("/assessments/" + id + "/report:share",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().get("code")).isEqualTo("NOT_FOUND");
    }

    @Test
    void shareReadyReportReturnsCredential() {
        anon();
        String id = createAssessment();
        // 直接写入报告模拟评测完成
        var assessment = assessmentMapper.selectById(id);
        assessment.setReport("{\"report_type\":\"full\",\"overall\":{\"tier\":\"良好\"}}");
        assessment.setState("COMPLETED");
        assessmentMapper.updateById(assessment);

        ResponseEntity<Map> response = http.exchange("/assessments/" + id + "/report:share",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<?, ?> body = response.getBody();
        assertThat(String.valueOf(body.get("share_id"))).startsWith("sh_");
        assertThat(body.get("permission")).isEqualTo("public_readonly");
        assertThat(String.valueOf(body.get("share_url"))).contains(String.valueOf(body.get("share_id")));
        assertThat(body.get("expires_at")).isNotNull();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=ReportShareIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，404 路由不存在 / 编译错误

- [ ] **Step 3: 创建迁移 `V4__history_share.sql`**

```sql
create table report_share (
    share_id varchar(40) primary key,
    assessment_id varchar(40) not null references assessment(assessment_id),
    owner_type varchar(10) not null,
    owner_id varchar(40) not null,
    permission varchar(20) not null,
    expires_at timestamp with time zone not null,
    created_at timestamp with time zone not null default current_timestamp
);

create index idx_share_assessment on report_share(assessment_id);
```

- [ ] **Step 4: 创建 `ReportShare` 实体**

```java
package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("report_share")
public class ReportShare {

    @TableId
    private String shareId;

    private String assessmentId;

    private String ownerType;

    private String ownerId;

    private String permission;

    private OffsetDateTime expiresAt;

    private OffsetDateTime createdAt;
}
```

- [ ] **Step 5: 创建 `ReportShareMapper`**

```java
package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.ReportShare;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ReportShareMapper extends BaseMapper<ReportShare> {

    @Delete("delete from report_share where assessment_id = #{assessmentId}")
    int deleteByAssessmentId(@Param("assessmentId") String assessmentId);
}
```

- [ ] **Step 6: 创建 `ReportShareVO`**

```java
package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

import java.time.OffsetDateTime;

/**
 * 报告分享凭证响应。对应契约 ReportShare。
 */
@Builder
public record ReportShareVO(
        @JsonProperty("share_id") String shareId,
        @JsonProperty("share_url") String shareUrl,
        @JsonProperty("expires_at") OffsetDateTime expiresAt,
        @JsonProperty("permission") String permission
) {
}
```

- [ ] **Step 7: 在 `AppProperties` 加分享配置**

在 `uploadMaxSizeBytes` 字段之后追加：

```java
    private String shareBaseUrl = "https://s.chuangjian.example/";

    private int shareTtlDays = 7;
```

- [ ] **Step 8: 创建 `ReportShareService`**

```java
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.ReportShareVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.ReportShare;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/**
 * 报告分享服务。
 *
 * <p>为已就绪报告签发只读公开分享凭证并落库，删除评测时联动失效由历史服务调用 mapper 清理。
 */
@Slf4j
@Service
public class ReportShareService {

    private static final String PERMISSION_PUBLIC_READONLY = "public_readonly";

    private final AssessmentOwnership ownership;
    private final ReportShareMapper reportShareMapper;
    private final AppProperties appProperties;

    public ReportShareService(
            AssessmentOwnership ownership,
            ReportShareMapper reportShareMapper,
            AppProperties appProperties
    ) {
        this.ownership = ownership;
        this.reportShareMapper = reportShareMapper;
        this.appProperties = appProperties;
    }

    /**
     * 为评测报告生成分享凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属并确认报告已就绪</li>
     *   <li>生成 share_id、过期时间与公开只读权限并落库</li>
     *   <li>拼接分享链接返回凭证视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 分享凭证
     */
    @Transactional(rollbackFor = Exception.class)
    public ReportShareVO share(AuthContext authContext, String assessmentId) {
        Assessment assessment = ownership.require(authContext, assessmentId);
        if (assessment.getReport() == null || assessment.getReport().isBlank()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "报告尚未就绪");
        }
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        ReportShare reportShare = new ReportShare();
        reportShare.setShareId(IdGenerator.next("sh_"));
        reportShare.setAssessmentId(assessmentId);
        reportShare.setOwnerType(authContext.subjectType());
        reportShare.setOwnerId(authContext.subjectId());
        reportShare.setPermission(PERMISSION_PUBLIC_READONLY);
        reportShare.setExpiresAt(now.plusDays(appProperties.getShareTtlDays()));
        reportShare.setCreatedAt(now);
        reportShareMapper.insert(reportShare);
        log.info("生成报告分享凭证, assessmentId={}, shareId={}", assessmentId, reportShare.getShareId());
        return ReportShareVO.builder()
                .shareId(reportShare.getShareId())
                .shareUrl(appProperties.getShareBaseUrl() + reportShare.getShareId())
                .expiresAt(reportShare.getExpiresAt())
                .permission(PERMISSION_PUBLIC_READONLY)
                .build();
    }
}
```

- [ ] **Step 9: 在 `AssessmentController` 注入分享服务并加分享端点**

构造器再加一个依赖 `ReportShareService shareService`（与 historyService 并列），补充 import：

```java
import com.chuangjian.api.assessment.dto.ReportShareVO;
import com.chuangjian.api.assessment.service.ReportShareService;
```

新增端点：

```java
    /**
     * 生成报告分享凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验报告就绪并签发分享凭证</li>
     *   <li>返回分享链接与过期时间</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 分享凭证
     */
    @PostMapping("/assessments/{id}/report:share")
    public ReportShareVO shareReport(@PathVariable("id") String id, HttpServletRequest request) {
        return shareService.share(CurrentSubject.require(request), id);
    }
```

- [ ] **Step 10: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=ReportShareIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 2, Failures: 0）

- [ ] **Step 11: 提交**

```bash
git add services/api/src/main/resources/db/migration/V4__history_share.sql \
        services/api/src/main/java/com/chuangjian/api/assessment/entity/ReportShare.java \
        services/api/src/main/java/com/chuangjian/api/assessment/mapper/ReportShareMapper.java \
        services/api/src/main/java/com/chuangjian/api/assessment/dto/ReportShareVO.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/ReportShareService.java \
        services/api/src/main/java/com/chuangjian/api/common/AppProperties.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/ReportShareIT.java
git commit -m "feat(share): 报告分享端点 POST /assessments/{id}/report:share"
```

---

## Task 6: 删除记录 `DELETE /assessments/{id}`（联动隐私清理）

**Files:**
- Modify: `assessment/service/AssessmentHistoryService.java`
- Modify: `assessment/controller/AssessmentController.java`
- Test: `assessment/AssessmentDeleteIT.java`

- [ ] **Step 1: 写失败测试 `AssessmentDeleteIT`**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.assessment.entity.ReportShare;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentDeleteIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;
    @Autowired
    private AssessmentMapper assessmentMapper;
    @Autowired
    private AssessmentImageMapper assessmentImageMapper;
    @Autowired
    private ReportShareMapper reportShareMapper;

    @Test
    void deleteRemovesRecordImagesAndShares() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));

        String id = String.valueOf(http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", "窗"), headers), Map.class)
                .getBody().get("assessment_id"));
        http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", id + "/OVERALL.jpg", "slot", "OVERALL"), headers), Map.class);

        // 写入报告并生成分享，制造待清理的关联数据
        Assessment assessment = assessmentMapper.selectById(id);
        assessment.setReport("{\"report_type\":\"full\",\"overall\":{\"tier\":\"良好\"}}");
        assessmentMapper.updateById(assessment);
        http.exchange("/assessments/" + id + "/report:share", HttpMethod.POST,
                new HttpEntity<>(headers), Map.class);
        assertThat(reportShareMapper.selectList(new LambdaQueryWrapper<ReportShare>()
                .eq(ReportShare::getAssessmentId, id))).isNotEmpty();

        ResponseEntity<Void> response = http.exchange("/assessments/" + id, HttpMethod.DELETE,
                new HttpEntity<>(headers), Void.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(assessmentMapper.selectById(id)).isNull();
        assertThat(assessmentImageMapper.countByAssessmentId(id)).isZero();
        assertThat(reportShareMapper.selectList(new LambdaQueryWrapper<ReportShare>()
                .eq(ReportShare::getAssessmentId, id))).isEmpty();

        ResponseEntity<Map> getResponse = http.exchange("/assessments/" + id, HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);
        assertThat(getResponse.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentDeleteIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL，DELETE 端点不存在（405/404）

- [ ] **Step 3: 在 `AssessmentHistoryService` 加 `delete`（联动清理）**

构造器再注入 `AssessmentArtifactMapper artifactMapper` 与 `ReportShareMapper reportShareMapper`。补充 import：

```java
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.assessment.mapper.AssessmentArtifactMapper;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
```

新增字段与构造器参数（`AssessmentArtifactMapper artifactMapper, ReportShareMapper reportShareMapper`），并新增方法：

```java
    /**
     * 删除评测记录并联动隐私清理。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属于当前主体</li>
     *   <li>删除关联图片、中间产物与分享凭证</li>
     *   <li>删除评测主记录，确保删除后不可再访问</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     */
    @Transactional(rollbackFor = Exception.class)
    public void delete(AuthContext authContext, String assessmentId) {
        ownership.require(authContext, assessmentId);
        assessmentImageMapper.delete(new LambdaQueryWrapper<AssessmentImage>()
                .eq(AssessmentImage::getAssessmentId, assessmentId));
        artifactMapper.delete(new LambdaQueryWrapper<AssessmentArtifact>()
                .eq(AssessmentArtifact::getAssessmentId, assessmentId));
        reportShareMapper.deleteByAssessmentId(assessmentId);
        assessmentMapper.deleteById(assessmentId);
        log.info("删除评测并联动清理, assessmentId={}", assessmentId);
    }
```

> **说明：** OSS 物理对象删除属第 10 章隐私链路，MVP 后端先清库内引用（图片记录/中间产物/分享行）；OSS 异步清理另排，不阻塞本轨。`AssessmentImage` / `AssessmentArtifact` 实体的 `getAssessmentId` getter 由 Lombok `@Data` 提供，确认实体已有 `assessmentId` 字段（V1/V2 已建表对应）。

- [ ] **Step 4: 在 `AssessmentController` 加删除端点**

补充 import：

```java
import org.springframework.web.bind.annotation.ResponseStatus;
```

（`@DeleteMapping`、`HttpStatus` 已 import。）新增端点：

```java
    /**
     * 删除评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验归属并联动清理关联数据</li>
     *   <li>返回 204 表示删除成功</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     */
    @DeleteMapping("/assessments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") String id, HttpServletRequest request) {
        historyService.delete(CurrentSubject.require(request), id);
    }
```

- [ ] **Step 5: 运行测试确认通过**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test -Dtest=AssessmentDeleteIT -Dsurefire.failIfNoSpecifiedTests=false`
Expected: PASS（Tests run: 1, Failures: 0）

- [ ] **Step 6: 全量回归**

Run: `cd services/api && JAVA_HOME=/d/tool/jdk-17.0.15 mvn test`
Expected: BUILD SUCCESS，0 failures（含既有 28 + 本轨新增约 11 个测试）

- [ ] **Step 7: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentHistoryService.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/AssessmentDeleteIT.java
git commit -m "feat(history): 删除端点 DELETE /assessments/{id}（联动清理图片/产物/分享）"
```

---

## 收尾：文档同步

- [ ] **Step 1: 更新计划状态**

更新 `CLAUDE.md`、`README.md`、`docs/DEVELOPMENT.md` 计划状态表：计划 5A 标记为「✅ 完成并提交」。更新记忆 `project-status.md`。

```bash
git add CLAUDE.md README.md docs/DEVELOPMENT.md
git commit -m "docs: 计划 5A 历史管理与分享轨完成状态同步"
```

---

## 自查清单（Self-Review）

**1. 契约覆盖**
- `GET /assessments`（list + tier + cursor）→ Task 2 ✓
- `GET /assessments:stats` → Task 3 ✓
- `PATCH /assessments/{id}`（rename）→ Task 4 ✓
- `POST /assessments/{id}/report:share` → Task 5 ✓
- `DELETE /assessments/{id}`（联动清理）→ Task 6 ✓
- `AssessmentListItem` 字段（assessment_id/label/report_type/tier/score/date/imgs）→ AssessmentListItemVO ✓
- `AssessmentStats`（total/avg_score/pending_reshoot）→ AssessmentStatsVO ✓
- `ReportShare`（share_id/share_url/expires_at/permission）→ ReportShareVO ✓

**2. 类型一致性**
- `ReportSummaryExtractor.Summary(reportType, tier, score)` 在 list 与 stats 中签名一致 ✓
- `AssessmentHistoryService` 构造器依赖随任务递增：Task 2(3 个) → Task 4(+ownership, +assessmentService) → Task 6(+artifactMapper, +reportShareMapper)。执行时按最终形态一次性写全构造器，避免每任务改签名。**执行者注意：Task 2 写构造器时可直接预留全部 7 个依赖，或每任务追加——推荐每任务追加并让编译器驱动。**
- `ownership.require(...)` 返回 `Assessment`，rename/delete/share 一致 ✓

**3. 关键风险**
- H2 不支持 jsonb：已规避（report 解析在 Java 层）✓
- PATCH 方法 TestRestTemplate 兼容：Task 4 Step 6 有备用方案 ✓
- 冒号路径 `/assessments:stats`：与既有 `/images:detect-slot` 同款，已验证可行 ✓
- 鉴权放行：新端点均非白名单，自动走 Bearer 校验（`WebConfig` excludePathPatterns 不含 `/assessments**`）✓

---

## Execution Handoff

计划已保存至 `docs/superpowers/plans/2026-06-13-history-share-track.md`。两种执行方式：

1. **Subagent-Driven（推荐）** — 每个 Task 派发独立 subagent，任务间两段式审查，快速迭代
2. **Inline Execution** — 在当前会话用 executing-plans 批量执行，带检查点审查

选哪种？

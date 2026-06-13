# 补全增量重算轨 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 落地 PRD §8 补全闭环——缺图位推导（`GET /missing-slots`）+ 真实增量重算（`resubmit` 快照固化合并 + 新解锁维度）+ 局部→完整升级，并把报告 `report_type` 从「按 mode 写死」改为「按最小证据集动态判定」。

**Architecture:** 复用计划 4 的 `AssessmentEngine` 全量评测，resubmit 时**全量重跑 + 快照合并**：已评维度用上一版报告快照覆盖固化，只取新解锁维度的新分，再按弃权归一化重算总分（PRD §8.3）。缺图位推导纯查 `DimensionCatalog`，不跑引擎。resubmit 同步返回**预测**的新解锁维度（与 missing-slots 同源推导），worker 异步做实际重算。

**Tech Stack:** Java 17 · Spring Boot 3.3.5 · MyBatis-Plus · Jackson · JUnit5/AssertJ · H2(测试)。**真值源**：`窗鉴-PRD-功能需求文档.md` §7.1/§8.1-§8.6；`contracts/openapi.yaml`（`missing-slots`/`resubmit` 端点已定义）。

**核心约束（PRD §8.3 快照固化）：** 已评维度分数**不能因补全而变**；仅评新解锁维度，再按弃权归一化重算总分（弃权变少 → 总分会变，符合预期）。

**诚实边界（MVP）：** 历史管理（list/stats/rename/delete）、报告分享（report:share）**不在本轨**（另排 5A）。补全重算 `charged=false`（§8.3 不单独扣配额）；resubmit 防刷上限与计划 6 协调，本轨不重复实现限流。

---

## 关键设计决策（brainstorming 已定）

1. **范围**：仅补全增量重算（missing-slots + resubmit + 升级）。历史/分享另排。
2. **增量实现**：全量重跑 + 快照合并（复用 `engine.evaluate`，引擎核心改动小）。
3. **`report_type` 证据驱动**（已批准，会改计划 4 已落地行为）：
   - 现状：`report_type` 由创建时 `mode` 写死，full 模式缺最小证据走 `BLOCKED_RESHOOT`。
   - 改为：最小证据集（OVERALL+CORNER+HARDWARE）满足 → 出总分 → `full`；否则 → `partial`（锁定）。`BLOCKED_RESHOOT` 仅在**全部图片质检被拒**时触发，不再因缺图位触发。这样 partial 评测补齐三图位后自然升级为 full（§8.9）。
4. **resubmit 时序**：同步返回 `state=QUEUED` + **预测**的 `newly_unlocked_dimensions`（= 上一版报告中「因缺图位弃权」且现在图位已补齐的维度），worker 异步做实际快照合并重算。

---

## File Structure

| 文件 | 职责 |
|---|---|
| `assessment/service/MissingSlotDeriver.java` | 纯推导：缺图位 / 可解锁维度 / 升级必需图位 / 新解锁预测（查 DimensionCatalog + 现有图位） |
| `assessment/dto/MissingSlotsVO.java` | `GET /missing-slots` 响应（§8.6 固化字段） |
| `engine/IncrementalMerger.java` | 快照合并：旧报告 scored 维度固化 + 新解锁维度取新分 → 重算总分 |
| `engine/model/MergeResult.java` | 合并结果（mergedScores + newlyUnlocked） |

**修改：**
- `engine/EngineInput.java`（加可空 `priorReportJson`）
- `engine/EngineOutcome.java`（加 `newlyUnlockedDimensions`）
- `engine/AssessmentEngine.java`（证据驱动 overall + BLOCKED_RESHOOT 仅质量 + 增量合并路径）
- `engine/report/ReportAssembler.java`（`reportTypeOf` 证据驱动）
- `assessment/service/AssessmentService.java`（`resubmit` 真实回执 + `missingSlots` 方法）
- `assessment/controller/AssessmentController.java`（`GET /assessments/{id}/missing-slots`）
- `orchestration/AssessmentWorker.java`（增量路径分流）

---

## Task 1: 缺图位推导 + GET /missing-slots

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/dto/MissingSlotsVO.java`
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/MissingSlotDeriver.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`（加 `missingSlots`）
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java`（加端点）
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/MissingSlotDeriverTest.java`

- [ ] **Step 1: 写失败测试（纯推导，无 Spring）**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.assessment.service.MissingSlotDeriver;
import com.chuangjian.api.engine.model.DimensionCatalog;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class MissingSlotDeriverTest {

    private final MissingSlotDeriver deriver = new MissingSlotDeriver(new DimensionCatalog());

    @Test
    void minEvidenceLeavesOptionalSlotsMissingAndUnlockable() {
        // 仅最小证据集：D9(SECTION)/D5(SEAL)/D6(DRAINAGE) 仍缺图位
        MissingSlotsVO vo = deriver.derive(Set.of("OVERALL", "CORNER", "HARDWARE"));
        assertThat(vo.getRequiredForOverall()).isEmpty();
        assertThat(vo.getMissingSlots()).contains("SECTION", "SEAL", "DRAINAGE");
        assertThat(vo.getUnlockDimensions()).contains("D9", "D5", "D6");
        assertThat(vo.getOptionalImprovements()).contains("SECTION", "SEAL", "DRAINAGE");
    }

    @Test
    void missingMinSlotsListedAsRequiredForOverall() {
        // 仅 OVERALL：缺 CORNER/HARDWARE 是升级综合分的必需图位
        MissingSlotsVO vo = deriver.derive(Set.of("OVERALL"));
        assertThat(vo.getRequiredForOverall()).containsExactlyInAnyOrder("CORNER", "HARDWARE");
    }

    @Test
    void predictsNewlyUnlockedFromPriorAbstained() {
        // 上一版报告 D9 因缺 SECTION 弃权；现已补 SECTION → 预测解锁 D9
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D9\",\"status\":\"abstained\",\"abstain_reason\":\"missing_slots:SECTION\"},"
                + "{\"dimension\":\"D4\",\"status\":\"scored\"}]}";
        List<String> unlocked = deriver.predictNewlyUnlocked(priorReport,
                Set.of("OVERALL", "CORNER", "HARDWARE", "SECTION"));
        assertThat(unlocked).containsExactly("D9");
    }

    @Test
    void doesNotPredictUnlockForHallucinationAbstention() {
        // 因幻觉撤销弃权的维度，补图位也不算新解锁
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D4\",\"status\":\"abstained\",\"abstain_reason\":\"hallucination_revoke\"}]}";
        List<String> unlocked = deriver.predictNewlyUnlocked(priorReport, Set.of("OVERALL", "CORNER", "HARDWARE"));
        assertThat(unlocked).isEmpty();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=MissingSlotDeriverTest test`
Expected: 编译失败 / `MissingSlotDeriver`、`MissingSlotsVO` 不存在。

- [ ] **Step 3: 写实现**

`MissingSlotsVO.java`：

```java
package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;

/** GET /assessments/{id}/missing-slots 响应（PRD §8.6 固化字段）。 */
@Data
@Builder
public class MissingSlotsVO {

    @JsonProperty("missing_slots")
    private List<String> missingSlots;

    @JsonProperty("unlock_dimensions")
    private List<String> unlockDimensions;

    @JsonProperty("required_for_overall")
    private List<String> requiredForOverall;

    @JsonProperty("optional_improvements")
    private List<String> optionalImprovements;
}
```

`MissingSlotDeriver.java`：

```java
package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.engine.model.Dimension;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 缺图位与可解锁维度推导（PRD §8.6）。纯查 DimensionCatalog + 现有图位,不跑引擎。
 * requiredSlots 为 AND 语义:维度全部图位到位才可评。
 */
@Component
public class MissingSlotDeriver {

    private static final Set<String> MIN_FULL_EVIDENCE = Set.of("OVERALL", "CORNER", "HARDWARE");
    private static final String MISSING_PREFIX = "missing_slots:";

    private final DimensionCatalog dimensionCatalog;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public MissingSlotDeriver(DimensionCatalog dimensionCatalog) {
        this.dimensionCatalog = dimensionCatalog;
    }

    /**
     * 推导当前图位下的缺口视图。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>遍历维度目录,找出图位未补齐的维度</li>
     *   <li>汇总缺失图位与可解锁维度</li>
     *   <li>区分升级综合分必需图位与可选改进图位</li>
     * </ol>
     *
     * @param presentSlots 当前已有图位
     * @return 缺口视图
     */
    public MissingSlotsVO derive(Set<String> presentSlots) {
        Set<String> missingSlots = new LinkedHashSet<>();
        List<String> unlockDimensions = new ArrayList<>();
        for (Dimension dimension : dimensionCatalog.all()) {
            List<String> lacking = dimension.requiredSlots().stream()
                    .filter(slot -> !presentSlots.contains(slot))
                    .toList();
            if (!lacking.isEmpty()) {
                missingSlots.addAll(lacking);
                unlockDimensions.add(dimension.code());
            }
        }
        List<String> requiredForOverall = MIN_FULL_EVIDENCE.stream()
                .filter(slot -> !presentSlots.contains(slot))
                .toList();
        List<String> optionalImprovements = missingSlots.stream()
                .filter(slot -> !MIN_FULL_EVIDENCE.contains(slot))
                .toList();
        return MissingSlotsVO.builder()
                .missingSlots(new ArrayList<>(missingSlots))
                .unlockDimensions(unlockDimensions)
                .requiredForOverall(requiredForOverall)
                .optionalImprovements(optionalImprovements)
                .build();
    }

    /**
     * 预测补全后新解锁的维度（resubmit 同步回执用）。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>解析上一版报告,取因缺图位弃权的维度</li>
     *   <li>过滤出当前图位已补齐(requiredSlots 全到位)的维度</li>
     *   <li>返回这些维度码作为预测新解锁集</li>
     * </ol>
     *
     * @param priorReportJson 上一版报告 JSON
     * @param presentSlots 当前已有图位
     * @return 预测新解锁维度码
     */
    public List<String> predictNewlyUnlocked(String priorReportJson, Set<String> presentSlots) {
        List<String> unlocked = new ArrayList<>();
        try {
            JsonNode dimensions = objectMapper.readTree(priorReportJson).path("dimensions");
            for (JsonNode dimension : dimensions) {
                String code = dimension.path("dimension").asText();
                String reason = dimension.path("abstain_reason").asText("");
                boolean abstainedForSlots = "abstained".equals(dimension.path("status").asText())
                        && reason.startsWith(MISSING_PREFIX);
                if (abstainedForSlots && presentSlots.containsAll(dimensionCatalog.byCode(code).requiredSlots())) {
                    unlocked.add(code);
                }
            }
        } catch (Exception exception) {
            throw new IllegalStateException("解析上一版报告失败", exception);
        }
        return unlocked;
    }
}
```

`AssessmentService.java` 增加（注入 `MissingSlotDeriver`，构造器追加；在 `report` 方法附近加）：

```java
    /**
     * 返回评测当前缺图位视图。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验评测归属</li>
     *   <li>读取当前已登记图位</li>
     *   <li>调推导器返回缺口视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 缺图位视图
     */
    public MissingSlotsVO missingSlots(AuthContext authContext, String assessmentId) {
        loadOwned(authContext, assessmentId);
        Set<String> presentSlots = assessmentImageMapper.selectByAssessmentId(assessmentId).stream()
                .map(AssessmentImage::getSlot)
                .collect(java.util.stream.Collectors.toSet());
        return missingSlotDeriver.derive(presentSlots);
    }
```

`AssessmentController.java` 增加端点（在 resubmit 后）：

```java
    /**
     * 返回评测缺图位与可解锁维度。
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 缺图位视图
     */
    @GetMapping("/assessments/{id}/missing-slots")
    public MissingSlotsVO missingSlots(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.missingSlots(CurrentSubject.require(request), id);
    }
```

（`AssessmentController` 顶部 import `com.chuangjian.api.assessment.dto.MissingSlotsVO`。）

- [ ] **Step 4: 运行测试确认通过**

Run: `mvn -Dtest=MissingSlotDeriverTest test`
Expected: 4 tests PASS。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/dto/MissingSlotsVO.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/MissingSlotDeriver.java \
        services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java \
        services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java \
        services/api/src/test/java/com/chuangjian/api/assessment/MissingSlotDeriverTest.java
git commit -m "feat(completion): missing-slots derivation and endpoint"
```

---

## Task 2: report_type 改证据驱动

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/AssessmentEngine.java`（overall 按证据 + BLOCKED_RESHOOT 仅质量）
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/report/ReportAssembler.java`（`reportTypeOf` 去 mode）
- Test: `services/api/src/test/java/com/chuangjian/api/engine/ReportTypeEvidenceIT.java`

- [ ] **Step 1: 写失败测试（partial 模式补齐最小证据 → 出 full 报告）**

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

class ReportTypeEvidenceIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker assessmentWorker;

    @Test
    void partialModeWithMinEvidenceProducesFullReport() {
        Map anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));

        // partial 模式创建,但补齐最小证据三图位
        Map created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "partial"), headers), Map.class).getBody();
        String id = String.valueOf(created.get("assessment_id"));
        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", id + "/" + slot + ".jpg", "slot", slot), headers), Map.class);
        }
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        Map me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        assessmentWorker.processOne(Map.of("assessment_id", id, "owner_type", "device",
                "owner_id", String.valueOf(me.get("device_user_id"))));

        Map report = http.exchange("/assessments/" + id + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        // 证据驱动:最小证据满足 → full,出总分
        assertThat(report.get("report_type")).isEqualTo("full");
        assertThat((Map) report.get("overall")).isNotEmpty();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=ReportTypeEvidenceIT test`
Expected: FAIL——当前 partial 模式恒为 partial，`report_type` 为 partial、overall 为空。

- [ ] **Step 3: 改证据驱动**

`AssessmentEngine.java` 改 BLOCKED_RESHOOT 条件（仅全部被拒才打回，去掉缺图位分支）：

```java
        if (qualityGate.acceptedImages().isEmpty()) {
            return new EngineOutcome(
                    "BLOCKED_RESHOOT",
                    null,
                    artifacts,
                    List.of(),
                    qualityStatuses(qualityGate.qualityByImageId()),
                    Map.of(),
                    "照片质量不达标");
        }
```

`AssessmentEngine.java` 改 overall 计算（按最小证据集，不看 mode）。新增常量与判定，替换原 line 85：

```java
    private static final Set<String> MIN_FULL_EVIDENCE = Set.of("OVERALL", "CORNER", "HARDWARE");

    // ...evaluate 内,替换原 overallResult 赋值行：
        boolean minEvidence = acceptedSlots.containsAll(MIN_FULL_EVIDENCE);
        OverallResult overallResult = minEvidence ? aggregator.aggregate(scoringStageResult.dimensionScores()) : null;
```

> 注：`acceptedSlots` 已在 BLOCKED 判定前算出（`qualityGate.acceptedImages()...collect(toSet())`）;若原代码该变量作用域不够,提升到方法体顶部复用。`MIN_FULL_EVIDENCE` 若已存在则不重复声明。

`ReportAssembler.java` 改 `reportTypeOf`（去掉 mode 依赖）：

```java
    private String reportTypeOf(Assessment assessment, OverallResult overallResult, AuthenticityResult authenticityResult) {
        if ("suspected_render".equals(authenticityResult.verdict()) || "suspected_stolen".equals(authenticityResult.verdict())) {
            return "unauthentic";
        }
        if (overallResult != null) {
            return "full";
        }
        return "partial";
    }
```

> `assessment` 参数保留（签名不变,避免牵动调用方）;现仅按 `overallResult` 是否存在判定。`overallResult != null` 等价于「最小证据满足且有可评维度」。

- [ ] **Step 4: 运行测试确认通过 + 回归**

Run: `mvn -Dtest=ReportTypeEvidenceIT,WorkerFlowIT,AssessmentWorkerAuthenticityIT test`
Expected: 全 PASS（full happy 仍 full；unauthentic 仍 unauthentic；partial+最小证据 → full）。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/AssessmentEngine.java \
        services/api/src/main/java/com/chuangjian/api/engine/report/ReportAssembler.java \
        services/api/src/test/java/com/chuangjian/api/engine/ReportTypeEvidenceIT.java
git commit -m "feat(completion): evidence-driven report_type (enables partial to full upgrade)"
```

---

## Task 3: 快照合并 + 引擎增量路径

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/engine/model/MergeResult.java`
- Create: `services/api/src/main/java/com/chuangjian/api/engine/IncrementalMerger.java`
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/EngineInput.java`（加 `priorReportJson`）
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/EngineOutcome.java`（加 `newlyUnlockedDimensions`）
- Modify: `services/api/src/main/java/com/chuangjian/api/engine/AssessmentEngine.java`（增量合并路径）
- Test: `services/api/src/test/java/com/chuangjian/api/engine/IncrementalMergerTest.java`

- [ ] **Step 1: 写失败测试（快照固化 + 新解锁取新分）**

```java
package com.chuangjian.api.engine;

import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.MergeResult;
import com.chuangjian.api.engine.model.ScoreRange;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class IncrementalMergerTest {

    private final IncrementalMerger merger = new IncrementalMerger(new ObjectMapper());

    private DimensionScore scored(String code, int median) {
        return new DimensionScore(code, code, "scored", new ScoreRange(median - 4, median, median + 4),
                "high", 1.0d, "良好", false, null, List.of());
    }

    private DimensionScore abstained(String code) {
        return new DimensionScore(code, code, "abstained", null, "low", 0.0d, null, false,
                "missing_slots:SECTION", List.of());
    }

    @Test
    void freezesPriorScoredAndTakesFreshForNewlyUnlocked() {
        // 上一版:D4=70(已评), D9=弃权;本次全量重跑:D4=88(漂移), D9=66(新解锁)
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D4\",\"status\":\"scored\","
                + "\"score_range\":{\"min\":66,\"median\":70,\"max\":74},\"confidence\":\"high\","
                + "\"variance\":1.0,\"matched_tier\":\"良好\",\"challenger_flag\":false,\"abstain_reason\":null,\"evidence_boxes\":[]},"
                + "{\"dimension\":\"D9\",\"status\":\"abstained\",\"abstain_reason\":\"missing_slots:SECTION\",\"evidence_boxes\":[]}]}";
        List<DimensionScore> fresh = List.of(scored("D4", 88), scored("D9", 66));

        MergeResult result = merger.merge(fresh, priorReport);

        DimensionScore d4 = result.mergedScores().stream().filter(s -> s.dimension().equals("D4")).findFirst().orElseThrow();
        DimensionScore d9 = result.mergedScores().stream().filter(s -> s.dimension().equals("D9")).findFirst().orElseThrow();
        assertThat(d4.scoreRange().median()).isEqualTo(70);   // 固化,不取漂移后的 88
        assertThat(d9.scoreRange().median()).isEqualTo(66);   // 新解锁,取新分
        assertThat(result.newlyUnlockedDimensions()).containsExactly("D9");
    }

    @Test
    void priorAbstainedStaysAbstainedWhenStillUnscorable() {
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D9\",\"status\":\"abstained\","
                + "\"abstain_reason\":\"missing_slots:SECTION\",\"evidence_boxes\":[]}]}";
        List<DimensionScore> fresh = List.of(abstained("D9"));
        MergeResult result = merger.merge(fresh, priorReport);
        assertThat(result.newlyUnlockedDimensions()).isEmpty();
        assertThat(result.mergedScores().get(0).status()).isEqualTo("abstained");
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=IncrementalMergerTest test`
Expected: 编译失败 / `IncrementalMerger`、`MergeResult` 不存在。

- [ ] **Step 3: 写实现**

`MergeResult.java`：

```java
package com.chuangjian.api.engine.model;

import java.util.List;

/** 快照合并结果:固化后的维度集 + 本次新解锁维度码。 */
public record MergeResult(List<DimensionScore> mergedScores, List<String> newlyUnlockedDimensions) {
}
```

`IncrementalMerger.java`：

```java
package com.chuangjian.api.engine;

import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.MergeResult;
import com.chuangjian.api.engine.model.ScoreRange;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 快照固化合并（PRD §8.3）。上一版报告中已评维度固化不变,只对原弃权、本次已评的维度取新分。
 */
@Component
public class IncrementalMerger {

    private final ObjectMapper objectMapper;

    public IncrementalMerger(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * 合并上一版快照与本次全量重跑结果。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>解析上一版报告维度,建立维度码 → 旧维度分映射</li>
     *   <li>遍历本次维度:旧已评则固化覆盖,否则取本次结果</li>
     *   <li>收集原弃权、本次已评的维度作为新解锁集</li>
     * </ol>
     *
     * @param freshScores 本次全量重跑维度分
     * @param priorReportJson 上一版报告 JSON
     * @return 合并结果
     */
    public MergeResult merge(List<DimensionScore> freshScores, String priorReportJson) {
        Map<String, JsonNode> priorByCode = parsePrior(priorReportJson);
        List<DimensionScore> merged = new ArrayList<>();
        List<String> newlyUnlocked = new ArrayList<>();
        for (DimensionScore fresh : freshScores) {
            JsonNode prior = priorByCode.get(fresh.dimension());
            boolean priorScored = prior != null && "scored".equals(prior.path("status").asText());
            if (priorScored) {
                merged.add(reconstruct(prior));
                continue;
            }
            merged.add(fresh);
            boolean priorAbstained = prior != null && "abstained".equals(prior.path("status").asText());
            if (priorAbstained && "scored".equals(fresh.status())) {
                newlyUnlocked.add(fresh.dimension());
            }
        }
        return new MergeResult(merged, newlyUnlocked);
    }

    private Map<String, JsonNode> parsePrior(String priorReportJson) {
        Map<String, JsonNode> byCode = new LinkedHashMap<>();
        try {
            for (JsonNode dimension : objectMapper.readTree(priorReportJson).path("dimensions")) {
                byCode.put(dimension.path("dimension").asText(), dimension);
            }
        } catch (Exception exception) {
            throw new IllegalStateException("解析上一版报告失败", exception);
        }
        return byCode;
    }

    private DimensionScore reconstruct(JsonNode node) {
        JsonNode range = node.path("score_range");
        ScoreRange scoreRange = range.isMissingNode() || range.isNull()
                ? null
                : new ScoreRange(range.path("min").asInt(), range.path("median").asInt(), range.path("max").asInt());
        List<EvidenceBox> boxes = new ArrayList<>();
        for (JsonNode box : node.path("evidence_boxes")) {
            List<Integer> bbox = new ArrayList<>();
            box.path("bbox").forEach(coordinate -> bbox.add(coordinate.asInt()));
            boxes.add(new EvidenceBox(box.path("image_id").asText(), bbox, box.path("note").asText("")));
        }
        return new DimensionScore(
                node.path("dimension").asText(),
                node.path("label").asText(),
                node.path("status").asText(),
                scoreRange,
                node.path("confidence").asText(null),
                node.path("variance").asDouble(0.0d),
                node.path("matched_tier").asText(null),
                node.path("challenger_flag").asBoolean(false),
                node.path("abstain_reason").isNull() ? null : node.path("abstain_reason").asText(null),
                boxes);
    }
}
```

`EngineInput.java`（加可空 `priorReportJson`）：

```java
package com.chuangjian.api.engine;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;

import java.util.List;

/** 引擎输入。priorReportJson 非空时走增量快照合并路径（resubmit）。 */
public record EngineInput(Assessment assessment, List<AssessmentImage> images, String priorReportJson) {

    public EngineInput(Assessment assessment, List<AssessmentImage> images) {
        this(assessment, images, null);
    }
}
```

`EngineOutcome.java`（加 `newlyUnlockedDimensions`）：

```java
package com.chuangjian.api.engine;

import java.util.List;
import java.util.Map;

public record EngineOutcome(
        String finalState,
        String reportJson,
        List<Map<String, Object>> artifacts,
        List<Map<String, String>> statusDimensions,
        Map<String, String> qualityStatusByImageId,
        Map<String, Object> measurementsByImageId,
        List<String> newlyUnlockedDimensions,
        String failureReason) {
}
```

`AssessmentEngine.java`：注入 `IncrementalMerger`（构造器追加），在 overall 计算前插入合并分流，并更新两处 `EngineOutcome` 构造（加 `newlyUnlockedDimensions` 参数）。替换 overall 段：

```java
        List<DimensionScore> effectiveScores = scoringStageResult.dimensionScores();
        List<String> newlyUnlocked = List.of();
        if (input.priorReportJson() != null) {
            com.chuangjian.api.engine.model.MergeResult mergeResult =
                    incrementalMerger.merge(effectiveScores, input.priorReportJson());
            effectiveScores = mergeResult.mergedScores();
            newlyUnlocked = mergeResult.newlyUnlockedDimensions();
        }
        boolean minEvidence = acceptedSlots.containsAll(MIN_FULL_EVIDENCE);
        OverallResult overallResult = minEvidence ? aggregator.aggregate(effectiveScores) : null;
        String report = reportAssembler.assemble(assessment, overallResult, effectiveScores, authenticityResult);
```

> 后续 `statusPayload`/COMPLETED 返回均改用 `effectiveScores`;成功返回的 `EngineOutcome` 第 7 参传 `newlyUnlocked`,BLOCKED_RESHOOT/BLOCKED_AUTHENTICITY 返回传 `List.of()`。

- [ ] **Step 4: 运行测试确认通过 + 回归**

Run: `mvn -Dtest=IncrementalMergerTest,WorkerFlowIT,ReportTypeEvidenceIT test`
Expected: 全 PASS（初次提交 priorReportJson=null,行为不变；合并单测通过）。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/engine/model/MergeResult.java \
        services/api/src/main/java/com/chuangjian/api/engine/IncrementalMerger.java \
        services/api/src/main/java/com/chuangjian/api/engine/EngineInput.java \
        services/api/src/main/java/com/chuangjian/api/engine/EngineOutcome.java \
        services/api/src/main/java/com/chuangjian/api/engine/AssessmentEngine.java
git commit -m "feat(completion): snapshot-merge incremental engine path"
```

---

## Task 4: resubmit 真实回执 + worker 增量分流 + 端到端

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`（`resubmit` 真实回执 + worker 取 prior report 辅助方法）
- Modify: `services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentWorker.java`（增量路径分流 + 落新解锁）
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ResubmitIncrementalIT.java`

- [ ] **Step 1: 写失败测试（快照固化 + 升级 + 新解锁）**

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.orchestration.AssessmentWorker;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ResubmitIncrementalIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker assessmentWorker;

    private HttpHeaders headers;
    private String deviceUserId;

    private void auth() {
        Map anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));
        deviceUserId = String.valueOf(http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class)
                .getBody().get("device_user_id"));
    }

    private void addImage(String id, String slot) {
        http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", id + "/" + slot + ".jpg", "slot", slot), headers), Map.class);
    }

    private void runWorker(String id) {
        assessmentWorker.processOne(Map.of("assessment_id", id, "owner_type", "device", "owner_id", deviceUserId));
    }

    @Test
    void resubmitUnlocksNewDimensionAndFreezesPriorScores() {
        auth();
        Map created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers), Map.class).getBody();
        String id = String.valueOf(created.get("assessment_id"));
        // 初次:最小证据三图位 → D9(SECTION) 弃权
        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            addImage(id, slot);
        }
        http.exchange("/assessments/" + id + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(id);
        Map firstReport = http.exchange("/assessments/" + id + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        int d4First = d4Median(firstReport);

        // 补 SECTION → resubmit
        addImage(id, "SECTION");
        Map resubmit = http.exchange("/assessments/" + id + "/resubmit", HttpMethod.POST,
                new HttpEntity<>(headers), Map.class).getBody();
        // 同步回执:预测解锁 D9, charged=false, version 自增
        assertThat((List<?>) resubmit.get("newly_unlocked_dimensions")).contains("D9");
        assertThat(resubmit.get("charged")).isEqualTo(false);
        assertThat(resubmit.get("state")).isEqualTo("QUEUED");

        runWorker(id);
        Map secondReport = http.exchange("/assessments/" + id + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        // D9 解锁出分,D4 快照固化不变
        assertThat(dimensionStatus(secondReport, "D9")).isEqualTo("scored");
        assertThat(d4Median(secondReport)).isEqualTo(d4First);
    }

    @SuppressWarnings("unchecked")
    private int d4Median(Map report) {
        return ((List<Map<String, Object>>) report.get("dimensions")).stream()
                .filter(d -> "D4".equals(d.get("dimension")))
                .map(d -> (Map<String, Object>) d.get("score_range"))
                .map(r -> (Integer) r.get("median"))
                .findFirst().orElseThrow();
    }

    @SuppressWarnings("unchecked")
    private String dimensionStatus(Map report, String code) {
        return ((List<Map<String, Object>>) report.get("dimensions")).stream()
                .filter(d -> code.equals(d.get("dimension")))
                .map(d -> (String) d.get("status"))
                .findFirst().orElseThrow();
    }
}
```

- [ ] **Step 2: 运行测试确认失败**

Run: `mvn -Dtest=ResubmitIncrementalIT test`
Expected: FAIL——resubmit 回执 `newly_unlocked_dimensions` 为空；worker 未走增量路径，D9 仍弃权。

- [ ] **Step 3: 写实现**

`AssessmentService.java` 改 `resubmit`（同步预测新解锁 + 真实回执）：

```java
    @Transactional(rollbackFor = Exception.class)
    public AssessmentResubmitVO resubmit(AuthContext authContext, String assessmentId) {
        Assessment assessment = loadOwned(authContext, assessmentId);
        Set<String> presentSlots = assessmentImageMapper.selectByAssessmentId(assessmentId).stream()
                .map(AssessmentImage::getSlot)
                .collect(java.util.stream.Collectors.toSet());
        List<String> predictedUnlocked = assessment.getReport() == null
                ? List.of()
                : missingSlotDeriver.predictNewlyUnlocked(assessment.getReport(), presentSlots);
        assessment.setState("QUEUED");
        assessmentMapper.updateById(assessment);
        assessmentQueueClient.enqueue(Map.of(
                "assessment_id", assessmentId,
                "owner_type", authContext.subjectType(),
                "owner_id", authContext.subjectId()
        ));
        return AssessmentResubmitVO.builder()
                .assessmentId(assessmentId)
                .reportVersion(assessment.getReportVersion() + 1)
                .state("QUEUED")
                .newlyUnlockedDimensions(predictedUnlocked)
                .charged(false)
                .build();
    }
```

`AssessmentWorker.java` 增量分流（读 prior report 注入 EngineInput）。改 EngineInput 构造：

```java
            Assessment current = assessmentService.loadForWorker(assessmentId);
            String priorReport = current.getReport();    // 非空 → 增量快照合并
            assessmentService.advanceState(assessmentId, "QUALITY_GATE");
            EngineInput input = new EngineInput(
                    current,
                    assessmentService.loadImages(assessmentId),
                    priorReport);
            assessmentService.advanceState(assessmentId, "MEASURING");
            assessmentService.advanceState(assessmentId, "AGGREGATING");
            EngineOutcome outcome = assessmentEngine.evaluate(input);
```

> 其余 worker 逻辑（落 artifact、按 finalState 分流）不变。`outcome.newlyUnlockedDimensions()` 现已可用,如需可在 COMPLETED 时落库审计,本任务不强制。`complete` 内部应已递增 `report_version`;若未递增,补一行 `assessment.setReportVersion(reportVersion+1)`(与回执口径一致)。

> 重要:`loadForWorker` 返回的 `Assessment` 的 `report` 字段是**上一版报告**;首次提交时为 null → `priorReportJson=null` → 全量路径,行为不变。

- [ ] **Step 4: 运行测试确认通过 + 全量回归**

Run: `mvn test`
Expected: 全 PASS（含 ResubmitIncrementalIT：D9 解锁 scored、D4 固化不变、回执预测 D9）。

- [ ] **Step 5: 提交**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java \
        services/api/src/main/java/com/chuangjian/api/orchestration/AssessmentWorker.java \
        services/api/src/test/java/com/chuangjian/api/assessment/ResubmitIncrementalIT.java
git commit -m "feat(completion): real incremental resubmit with snapshot freezing"
```

---

## Self-Review

**1. Spec coverage（逐节对照 PRD §7.1/§8）**

| PRD | 落点 |
|---|---|
| §7.1 三态由证据驱动 | Task 2（report_type 去 mode，按最小证据集） |
| §8.6 `GET /missing-slots` 四字段 | Task 1（MissingSlotsVO + Deriver） |
| §8.3 快照固化（已评不重算） | Task 3（IncrementalMerger 固化旧 scored） |
| §8.3 弃权归一化重算总分 | Task 3（合并后 aggregator.aggregate） |
| §8.6 `resubmit` 回执 newly_unlocked/charged | Task 4（同步预测 + charged=false） |
| §8.8 增量重算生成新报告版本 | Task 4（report_version+1） |
| §8.9 局部→完整升级 | Task 2 + Task 4（补齐最小证据 → full） |
| §8.6 resubmit 只展示最新版本 | 默认（report 字段即最新,artifact 留版本号） |

未覆盖（明确另排，非缺口）：历史列表/统计/改名/删除（§8.1 F8.1-8.5）、报告分享 `report:share`（§7.3）→ 属计划 5A（历史与分享轨）。删除联动的「分享链接失效」依赖分享先落地,一并归 5A。resubmit 防刷上限归计划 6（codex 执行中）。

**2. Placeholder scan:** 无 TODO/TBD。Task 3/4 中对 `AssessmentEngine`/`worker` 的改动以「替换某段」描述并给出完整替换代码块；注中说明的是作用域/已有方法复用，非占位。

**3. Type consistency:** `MissingSlotDeriver.derive(Set<String>)→MissingSlotsVO`、`predictNewlyUnlocked(String,Set)→List<String>`、`IncrementalMerger.merge(List<DimensionScore>,String)→MergeResult`、`EngineInput(assessment,images,priorReportJson)`、`EngineOutcome(...,newlyUnlockedDimensions,failureReason)`、`AssessmentResubmitVO`（已存在，字段匹配）跨任务一致。`DimensionScore` 10 字段构造与重建严格对齐（dimension/label/status/scoreRange/confidence/variance/matchedTier/challengerFlag/abstainReason/evidenceBoxes）。`Aggregator.aggregate(List<DimensionScore>)` 复用不变。`EngineOutcome` 构造从 7 参变 8 参——Task 3 同步更新 `AssessmentEngine` 全部三处返回点。

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-13-completion-recompute-track.md`. Two execution options:

**1. Subagent-Driven (recommended)** - 每个 Task 派新 subagent，任务间双段 review。

**2. Inline Execution** - 本会话内用 executing-plans 批量执行，带检查点。

**前置条件:** 本地需 JDK 17；本轨基于计划 4（评测引擎，已提交）。**与 codex 执行中的计划 6 协调点**：两者都改 `AssessmentService`，建议错峰或合并前 rebase；本轨 resubmit 不实现限流（留计划 6）。

Which approach?

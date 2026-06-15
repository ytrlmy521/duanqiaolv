# P0/P1 Backend Quality Slot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace backend slot detection and image quality placeholders with deterministic, profile-safe rules that support P0/P1 frontend flow without violating the evidence principle.

**Architecture:** Move object-key fixture logic out of `AssessmentService` into focused services. `SlotDetectionService` owns `/images:detect-slot` semantics and register-image slot resolution; `ImageQualityService` owns L1 quality-check and L2 submit filtering. Object-key fixture rules are enabled only for `local`, `test`, or `mock` profiles; non-mock profiles never use filenames as visual evidence.

**Tech Stack:** Java 17, Spring Boot 3.3, MyBatis-Plus, JUnit 5, existing `AbstractApiIT` integration harness.

---

## File Structure

- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/SlotDetectionService.java`
  - Detects slot from `object_key` only when active profile is `local`, `test`, or `mock`.
  - Returns `UNKNOWN`, `confidence=0.0`, `requires_user_confirmation=true` in non-mock profile when no real classifier is available.
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/ImageQualityService.java`
  - Evaluates L1 quality check using local/test/mock fixture rules.
  - Returns `passed=false`, `failed_checks=[]`, and an explicit hint in non-mock profile when CV quality service is unavailable.
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`
  - Injects both services.
  - Uses `SlotDetectionService` in `registerImage()` and `detectSlot()`.
  - Uses `ImageQualityService` in `qualityCheck()` and minimal evidence filtering.
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/controller/AssessmentController.java`
  - No route changes; only response shape remains contract-compatible.
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/SlotDetectionServiceTest.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityServiceTest.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityIT.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/AssessmentSubmitQualityIT.java`

## Task 1: SlotDetectionService Profile-Safe Rules

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/SlotDetectionService.java`
- Create: `services/api/src/test/java/com/chuangjian/api/assessment/SlotDetectionServiceTest.java`

- [ ] **Step 1: Write the failing unit test**

Create `services/api/src/test/java/com/chuangjian/api/assessment/SlotDetectionServiceTest.java`:

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.service.SlotDetectionService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class SlotDetectionServiceTest {

    @Test
    void localProfileUsesObjectKeyFixture() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("local");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.Result result = service.detect("as_1/CORNER-good.jpg");

        assertThat(result.slot()).isEqualTo("CORNER");
        assertThat(result.confidence()).isEqualTo(0.92);
        assertThat(result.requiresUserConfirmation()).isFalse();
    }

    @Test
    void testProfileUnknownRequiresConfirmation() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("test");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.Result result = service.detect("as_1/random.jpg");

        assertThat(result.slot()).isEqualTo("UNKNOWN");
        assertThat(result.confidence()).isEqualTo(0.4);
        assertThat(result.requiresUserConfirmation()).isTrue();
    }

    @Test
    void productionProfileNeverInfersSlotFromObjectKey() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.Result result = service.detect("as_1/CORNER-good.jpg");

        assertThat(result.slot()).isEqualTo("UNKNOWN");
        assertThat(result.confidence()).isEqualTo(0.0);
        assertThat(result.requiresUserConfirmation()).isTrue();
    }

    @Test
    void manualSlotIsConfirmedButNotVisualEvidence() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.Result result = service.resolveForRegistration("as_1/random.jpg", "SEAL");

        assertThat(result.slot()).isEqualTo("SEAL");
        assertThat(result.detectSlotStatus()).isEqualTo("SLOT_CONFIRMED");
        assertThat(result.requiresUserConfirmation()).isFalse();
    }
}
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
cd services/api
mvn -Dtest=SlotDetectionServiceTest test
```

Expected: FAIL because `SlotDetectionService` does not exist.

- [ ] **Step 3: Implement SlotDetectionService**

Create `services/api/src/main/java/com/chuangjian/api/assessment/service/SlotDetectionService.java`:

```java
package com.chuangjian.api.assessment.service;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
public class SlotDetectionService {

    private static final List<String> CAPTURE_SLOTS = List.of("OVERALL", "CORNER", "HARDWARE", "SECTION", "DRAINAGE", "SEAL");
    private final Environment environment;

    public SlotDetectionService(Environment environment) {
        this.environment = environment;
    }

    public Result detect(String objectKey) {
        if (!fixtureProfile()) {
            return new Result("UNKNOWN", 0.0, true, "SLOT_LOW_CONFIDENCE");
        }
        String normalized = objectKey == null ? "" : objectKey.toUpperCase();
        for (String slot : CAPTURE_SLOTS) {
            if (normalized.contains(slot)) {
                return new Result(slot, 0.92, false, "SLOT_DETECTED");
            }
        }
        return new Result("UNKNOWN", 0.4, true, "SLOT_LOW_CONFIDENCE");
    }

    public Result resolveForRegistration(String objectKey, String requestedSlot) {
        if (requestedSlot != null && !requestedSlot.isBlank()) {
            return new Result(requestedSlot, 1.0, false, "SLOT_CONFIRMED");
        }
        return detect(objectKey);
    }

    private boolean fixtureProfile() {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profile -> profile.equals("local") || profile.equals("test") || profile.equals("mock"));
    }

    public record Result(String slot, double confidence, boolean requiresUserConfirmation, String detectSlotStatus) {
    }
}
```

- [ ] **Step 4: Run the unit test and verify it passes**

Run:

```bash
cd services/api
mvn -Dtest=SlotDetectionServiceTest test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/SlotDetectionService.java services/api/src/test/java/com/chuangjian/api/assessment/SlotDetectionServiceTest.java
git commit -m "feat(api): add profile-safe slot detection service"
```

## Task 2: ImageQualityService L1 Rules

**Files:**
- Create: `services/api/src/main/java/com/chuangjian/api/assessment/service/ImageQualityService.java`
- Create: `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityServiceTest.java`

- [ ] **Step 1: Write the failing unit test**

Create `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityServiceTest.java`:

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.service.ImageQualityService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class ImageQualityServiceTest {

    @Test
    void localProfileMapsBlurFixtureToFailedCheck() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("local");
        ImageQualityService service = new ImageQualityService(environment);

        ImageQualityService.Result result = service.evaluate("as_1/OVERALL-blur.jpg");

        assertThat(result.passed()).isFalse();
        assertThat(result.failedChecks()).containsExactly("BLURRY");
        assertThat(result.hint()).contains("偏糊");
    }

    @Test
    void localProfilePassesCleanFixture() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("test");
        ImageQualityService service = new ImageQualityService(environment);

        ImageQualityService.Result result = service.evaluate("as_1/OVERALL-good.jpg");

        assertThat(result.passed()).isTrue();
        assertThat(result.failedChecks()).isEmpty();
        assertThat(result.status()).isEqualTo("QUALITY_PASSED");
    }

    @Test
    void productionProfileDoesNotPassByFilenameWhenCvUnavailable() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        ImageQualityService service = new ImageQualityService(environment);

        ImageQualityService.Result result = service.evaluate("as_1/OVERALL-good.jpg");

        assertThat(result.passed()).isFalse();
        assertThat(result.failedChecks()).isEmpty();
        assertThat(result.status()).isEqualTo("QUALITY_PENDING");
        assertThat(result.hint()).contains("暂无法核验");
    }
}
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
cd services/api
mvn -Dtest=ImageQualityServiceTest test
```

Expected: FAIL because `ImageQualityService` does not exist.

- [ ] **Step 3: Implement ImageQualityService**

Create `services/api/src/main/java/com/chuangjian/api/assessment/service/ImageQualityService.java`:

```java
package com.chuangjian.api.assessment.service;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;

@Service
public class ImageQualityService {

    private final Environment environment;

    public ImageQualityService(Environment environment) {
        this.environment = environment;
    }

    public Result evaluate(String objectKey) {
        if (!fixtureProfile()) {
            return new Result(false, List.of(), "图片质量暂无法核验, 请稍后重试", "QUALITY_PENDING");
        }
        String normalized = objectKey == null ? "" : objectKey.toLowerCase();
        if (normalized.contains("blur") || normalized.contains("blurry")) {
            return reject("BLURRY", "照片偏糊, 建议重拍");
        }
        if (normalized.contains("dark") || normalized.contains("underexposed")) {
            return reject("UNDEREXPOSED", "光线偏暗, 建议补光后重拍");
        }
        if (normalized.contains("occluded")) {
            return reject("OCCLUDED", "主体被遮挡, 请露出完整窗体");
        }
        if (normalized.contains("nonwindow")) {
            return reject("SUBJECT_MISSING", "未识别到系统窗主体");
        }
        return new Result(true, List.of(), "质量通过", "QUALITY_PASSED");
    }

    private Result reject(String check, String hint) {
        return new Result(false, List.of(check), hint, "QUALITY_REJECTED");
    }

    private boolean fixtureProfile() {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profile -> profile.equals("local") || profile.equals("test") || profile.equals("mock"));
    }

    public record Result(boolean passed, List<String> failedChecks, String hint, String status) {
    }
}
```

- [ ] **Step 4: Run the unit test and verify it passes**

Run:

```bash
cd services/api
mvn -Dtest=ImageQualityServiceTest test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/ImageQualityService.java services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityServiceTest.java
git commit -m "feat(api): add deterministic image quality service"
```

## Task 3: Wire Services Into AssessmentService

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityIT.java`

- [ ] **Step 1: Write the failing integration test**

Create `services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityIT.java`:

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ImageQualityIT extends AbstractApiIT {

    @Test
    void qualityCheckUpdatesImageStatusAndReturnsFailedChecks() {
        String assessmentId = createAssessment("full");
        ResponseEntity<Map> imageResponse = http.exchange(
                "/assessments/" + assessmentId + "/images",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", assessmentId + "/OVERALL-blur.jpg", "slot", "OVERALL"), headers),
                Map.class);
        String imageId = String.valueOf(imageResponse.getBody().get("image_id"));

        ResponseEntity<Map> response = http.exchange(
                "/images/" + imageId + "/quality-check",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class);

        assertThat(response.getStatusCode().is2xxSuccessful()).isTrue();
        assertThat(response.getBody().get("passed")).isEqualTo(false);
        assertThat((java.util.List<String>) response.getBody().get("failed_checks")).containsExactly("BLURRY");
        assertThat(response.getBody().get("hint")).asString().contains("偏糊");
    }
}
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
cd services/api
mvn -Dtest=ImageQualityIT test
```

Expected: FAIL because current `qualityCheck()` always returns `passed=true`.

- [ ] **Step 3: Inject new services and update register/detect/quality methods**

Modify `AssessmentService` constructor to accept `SlotDetectionService slotDetectionService` and `ImageQualityService imageQualityService`, assign them to private fields.

Replace `registerImage()` slot resolution block with:

```java
SlotDetectionService.Result slotResult = slotDetectionService.resolveForRegistration(request.getObjectKey(), request.getSlot());
String slot = slotResult.slot();
assessmentImage.setSlot(slot);
assessmentImage.setDetectSlotStatus(slotResult.detectSlotStatus());
assessmentImage.setSelectedForMeasurement(!"UNKNOWN".equals(slot) && !slotResult.requiresUserConfirmation());
```

Replace `detectSlot(String objectKey)` with:

```java
public Map<String, Object> detectSlot(String objectKey) {
    SlotDetectionService.Result result = slotDetectionService.detect(objectKey);
    return Map.of(
            "slot", result.slot(),
            "confidence", result.confidence(),
            "alternatives", List.of(),
            "requires_user_confirmation", result.requiresUserConfirmation()
    );
}
```

Replace `qualityCheck(String imageId)` with:

```java
@Transactional(rollbackFor = Exception.class)
public Map<String, Object> qualityCheck(String imageId) {
    AssessmentImage assessmentImage = assessmentImageMapper.selectById(imageId);
    if (assessmentImage == null) {
        throw new BusinessException(ErrorCode.NOT_FOUND);
    }
    ImageQualityService.Result result = imageQualityService.evaluate(assessmentImage.getObjectKey());
    assessmentImage.setQualityStatus(result.status());
    assessmentImage.setSelectedForMeasurement(Boolean.TRUE.equals(assessmentImage.getSelectedForMeasurement()) && result.passed());
    assessmentImageMapper.updateById(assessmentImage);
    return Map.of(
            "image_id", imageId,
            "passed", result.passed(),
            "failed_checks", result.failedChecks(),
            "hint", result.hint()
    );
}
```

Remove the old private `detectSlotFromObjectKey()` method after no callers remain.

- [ ] **Step 4: Run the integration test and focused regressions**

Run:

```bash
cd services/api
mvn -Dtest=ImageQualityIT,AssessmentSubmitIT,StatusReportIT test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java services/api/src/test/java/com/chuangjian/api/assessment/ImageQualityIT.java
git commit -m "feat(api): wire slot and quality rules into assessments"
```

## Task 4: L2 Submit Quality Gate Before Quota Reservation

**Files:**
- Modify: `services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java`
- Test: `services/api/src/test/java/com/chuangjian/api/assessment/AssessmentSubmitQualityIT.java`

- [ ] **Step 1: Write the failing integration test**

Create `services/api/src/test/java/com/chuangjian/api/assessment/AssessmentSubmitQualityIT.java`:

```java
package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.HttpClientErrorException;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AssessmentSubmitQualityIT extends AbstractApiIT {

    @Test
    void submitRejectsWhenRequiredSlotQualityFailed() {
        String assessmentId = createAssessment("full");
        addImage(assessmentId, "OVERALL", "OVERALL-blur.jpg");
        addImage(assessmentId, "CORNER", "CORNER-good.jpg");
        addImage(assessmentId, "HARDWARE", "HARDWARE-good.jpg");

        assertThatThrownBy(() -> http.exchange(
                "/assessments/" + assessmentId + "/submit",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class))
                .isInstanceOf(HttpClientErrorException.UnprocessableEntity.class)
                .hasMessageContaining("QUALITY_REJECTED");
    }

    private void addImage(String assessmentId, String slot, String fileName) {
        ResponseEntity<Map> imageResponse = http.exchange(
                "/assessments/" + assessmentId + "/images",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", assessmentId + "/" + fileName, "slot", slot), headers),
                Map.class);
        String imageId = String.valueOf(imageResponse.getBody().get("image_id"));
        http.exchange("/images/" + imageId + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
    }
}
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
cd services/api
mvn -Dtest=AssessmentSubmitQualityIT test
```

Expected: FAIL because `validateMinimalEvidence()` currently counts slots regardless of quality.

- [ ] **Step 3: Filter minimal evidence by selected and quality-passed images**

Replace `validateMinimalEvidence(Assessment assessment)` with:

```java
private void validateMinimalEvidence(Assessment assessment) {
    List<AssessmentImage> images = assessmentImageMapper.selectByAssessmentId(assessment.getAssessmentId());
    List<AssessmentImage> usableImages = images.stream()
            .filter(image -> Boolean.TRUE.equals(image.getSelectedForMeasurement()))
            .filter(image -> "QUALITY_PASSED".equals(image.getQualityStatus()))
            .filter(image -> image.getSlot() != null && !"UNKNOWN".equals(image.getSlot()))
            .toList();
    Set<String> availableSlots = usableImages.stream()
            .map(AssessmentImage::getSlot)
            .collect(java.util.stream.Collectors.toSet());
    if ("full".equals(assessment.getMode()) && !availableSlots.containsAll(MIN_FULL_EVIDENCE)) {
        boolean hasRejectedRequired = images.stream()
                .anyMatch(image -> MIN_FULL_EVIDENCE.contains(image.getSlot()) && "QUALITY_REJECTED".equals(image.getQualityStatus()));
        throw new BusinessException(hasRejectedRequired ? ErrorCode.QUALITY_REJECTED : ErrorCode.MIN_EVIDENCE_UNMET);
    }
    if ("partial".equals(assessment.getMode()) && availableSlots.isEmpty()) {
        boolean hasRejected = images.stream().anyMatch(image -> "QUALITY_REJECTED".equals(image.getQualityStatus()));
        throw new BusinessException(hasRejected ? ErrorCode.QUALITY_REJECTED : ErrorCode.MIN_EVIDENCE_UNMET);
    }
}
```

- [ ] **Step 4: Run focused tests and verify quota is not reserved on rejected submit**

Run:

```bash
cd services/api
mvn -Dtest=AssessmentSubmitQualityIT,AssessmentSubmitIT,SubmitRateLimitIT test
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/api/src/main/java/com/chuangjian/api/assessment/service/AssessmentService.java services/api/src/test/java/com/chuangjian/api/assessment/AssessmentSubmitQualityIT.java
git commit -m "feat(api): enforce quality gate before assessment submit"
```

## Task 5: Full Backend Verification

**Files:**
- Modify only files changed in previous tasks.

- [ ] **Step 1: Run backend full test suite**

Run:

```bash
cd services/api
mvn test
```

Expected: PASS. If JDK 17 is missing, stop and report the environment issue rather than changing code.

- [ ] **Step 2: Run contract checks**

Run:

```bash
cd contracts
npm run lint
npm test
```

Expected: PASS. No contract file should be modified for this plan.

- [ ] **Step 3: Confirm only intended files are changed**

Run:

```bash
git status --short
```

Expected: tracked changes are limited to backend service/test files already committed by prior tasks, plus pre-existing local generated files if present.

- [ ] **Step 4: Commit any missed verification-only doc change**

If no files changed, do not create a commit. If this task fixed a plan typo only, commit:

```bash
git add docs/superpowers/plans/2026-06-15-p0p1-backend-quality-slot-track.md
git commit -m "docs: clarify backend quality slot plan"
```

## Self-Review

- Spec coverage: covers profile-safe object key fixture isolation, UNKNOWN low-confidence behavior, L1 quality-check response shape, and L2 submit quality gate.
- Placeholder scan: no forbidden placeholder terms remain in task steps.
- Type consistency: `SlotDetectionService.Result` and `ImageQualityService.Result` signatures are introduced before use in `AssessmentService`.

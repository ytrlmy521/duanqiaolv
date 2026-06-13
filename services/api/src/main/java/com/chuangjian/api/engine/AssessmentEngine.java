package com.chuangjian.api.engine;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.MergeResult;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.report.ReportAssembler;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.chuangjian.api.engine.stage.Aggregator;
import com.chuangjian.api.engine.stage.AuthenticityChecker;
import com.chuangjian.api.engine.stage.CvMeasurementStage;
import com.chuangjian.api.engine.stage.QualityGateStage;
import com.chuangjian.api.engine.stage.VlmScoringStage;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class AssessmentEngine {

    private static final Set<String> MIN_FULL_EVIDENCE = Set.of("OVERALL", "CORNER", "HARDWARE");

    private final QualityGateStage qualityGateStage;
    private final CvMeasurementStage cvMeasurementStage;
    private final VlmScoringStage vlmScoringStage;
    private final Aggregator aggregator;
    private final AuthenticityChecker authenticityChecker;
    private final ReportAssembler reportAssembler;
    private final IncrementalMerger incrementalMerger;
    private final ObjectMapper objectMapper;

    public AssessmentEngine(
            QualityGateStage qualityGateStage,
            CvMeasurementStage cvMeasurementStage,
            VlmScoringStage vlmScoringStage,
            Aggregator aggregator,
            AuthenticityChecker authenticityChecker,
            ReportAssembler reportAssembler,
            IncrementalMerger incrementalMerger,
            ObjectMapper objectMapper) {
        this.qualityGateStage = qualityGateStage;
        this.cvMeasurementStage = cvMeasurementStage;
        this.vlmScoringStage = vlmScoringStage;
        this.aggregator = aggregator;
        this.authenticityChecker = authenticityChecker;
        this.reportAssembler = reportAssembler;
        this.incrementalMerger = incrementalMerger;
        this.objectMapper = objectMapper;
    }

    /**
     * 执行评测引擎主流程。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>先做图片质检并在全拒时直接阻断重拍</li>
     *   <li>对通过质检的图片执行测量、评分、真实性校验</li>
     *   <li>按证据与增量快照规则生成最终报告和状态产物</li>
     * </ol>
     *
     * @param input 引擎输入
     * @return 引擎输出
     */
    public EngineOutcome evaluate(EngineInput input) {
        Assessment assessment = input.assessment();
        List<AssessmentImage> images = input.images();
        QualityGateStage.QualityGateResult qualityGate = qualityGateStage.execute(images);
        List<Map<String, Object>> artifacts = new ArrayList<>();
        artifacts.add(Map.of(
                "artifact_type", "quality_gate",
                "artifact_key", "summary",
                "payload", Map.of("reject_hints", qualityGate.rejectHints(), "results", qualityGate.qualityByImageId())));
        Set<String> acceptedSlots = qualityGate.acceptedImages().stream().map(AssessmentImage::getSlot).collect(java.util.stream.Collectors.toSet());
        if (qualityGate.acceptedImages().isEmpty()) {
            return new EngineOutcome(
                    "BLOCKED_RESHOOT",
                    null,
                    artifacts,
                    List.of(),
                    qualityStatuses(qualityGate.qualityByImageId()),
                    Map.of(),
                    List.of(),
                    "照片质量不达标");
        }
        CvMeasurementStage.MeasurementStageResult measurementStageResult = cvMeasurementStage.execute(qualityGate.acceptedImages());
        artifacts.add(Map.of(
                "artifact_type", "measurements",
                "artifact_key", "summary",
                "payload", Map.of("measurements_by_slot", measurementStageResult.measurementsBySlot())));
        VlmScoringStage.ScoringStageResult scoringStageResult = vlmScoringStage.execute(
                qualityGate.acceptedImages(),
                measurementStageResult.measurementsBySlot());
        artifacts.addAll(scoringStageResult.artifacts());
        AuthenticityResult authenticityResult = authenticityChecker.execute(
                qualityGate.acceptedImages().stream().map(AssessmentImage::getObjectKey).toList());
        List<DimensionScore> effectiveScores = scoringStageResult.dimensionScores();
        List<String> newlyUnlockedDimensions = List.of();
        if (input.priorReportJson() != null) {
            MergeResult mergeResult = incrementalMerger.merge(effectiveScores, input.priorReportJson());
            effectiveScores = mergeResult.mergedScores();
            newlyUnlockedDimensions = mergeResult.newlyUnlockedDimensions();
        }
        boolean minEvidence = acceptedSlots.containsAll(MIN_FULL_EVIDENCE);
        OverallResult overallResult = minEvidence ? aggregator.aggregate(effectiveScores) : null;
        String report = reportAssembler.assemble(assessment, overallResult, effectiveScores, authenticityResult);
        artifacts.add(Map.of(
                "artifact_type", "authenticity",
                "artifact_key", "summary",
                "payload", Map.of("verdict", authenticityResult.verdict(), "confidence", authenticityResult.confidence())));
        artifacts.add(Map.of(
                "artifact_type", "status_dimensions",
                "artifact_key", "summary",
                "payload", statusPayload(effectiveScores)));
        String finalState = ("suspected_render".equals(authenticityResult.verdict()) || "suspected_stolen".equals(authenticityResult.verdict()))
                ? "BLOCKED_AUTHENTICITY" : "COMPLETED";
        return new EngineOutcome(
                finalState,
                report,
                artifacts,
                statusPayload(effectiveScores),
                qualityStatuses(qualityGate.qualityByImageId()),
                measurementPayload(measurementStageResult.measurementsByImageId()),
                newlyUnlockedDimensions,
                null);
    }

    private List<Map<String, String>> statusPayload(List<DimensionScore> scores) {
        List<Map<String, String>> statusDimensions = new ArrayList<>();
        boolean activeAssigned = false;
        for (DimensionScore score : scores) {
            String phase;
            if (!activeAssigned && "scored".equals(score.status())) {
                phase = "active";
                activeAssigned = true;
            } else if ("scored".equals(score.status())) {
                phase = "done";
            } else {
                phase = "pending";
            }
            Map<String, String> item = new LinkedHashMap<>();
            item.put("label", score.label());
            item.put("phase", phase);
            statusDimensions.add(item);
        }
        return statusDimensions;
    }

    private Map<String, String> qualityStatuses(Map<String, com.chuangjian.api.engine.client.CvDtos.CvQualityResult> qualityByImageId) {
        Map<String, String> statuses = new LinkedHashMap<>();
        qualityByImageId.forEach((imageId, result) -> statuses.put(imageId, result.passed() ? "QUALITY_ACCEPTED" : "QUALITY_REJECTED"));
        return statuses;
    }

    private Map<String, Object> measurementPayload(Map<String, com.chuangjian.api.engine.client.CvDtos.CvMeasureResult> measurementsByImageId) {
        Map<String, Object> payload = new LinkedHashMap<>();
        measurementsByImageId.forEach((imageId, result) -> payload.put(imageId, objectMapper.convertValue(result.measurements(), Map.class)));
        return payload;
    }
}

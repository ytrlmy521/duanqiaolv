package com.chuangjian.api.engine;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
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
    private final ObjectMapper objectMapper;

    public AssessmentEngine(
            QualityGateStage qualityGateStage,
            CvMeasurementStage cvMeasurementStage,
            VlmScoringStage vlmScoringStage,
            Aggregator aggregator,
            AuthenticityChecker authenticityChecker,
            ReportAssembler reportAssembler,
            ObjectMapper objectMapper) {
        this.qualityGateStage = qualityGateStage;
        this.cvMeasurementStage = cvMeasurementStage;
        this.vlmScoringStage = vlmScoringStage;
        this.aggregator = aggregator;
        this.authenticityChecker = authenticityChecker;
        this.reportAssembler = reportAssembler;
        this.objectMapper = objectMapper;
    }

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
        if (qualityGate.acceptedImages().isEmpty()
                || ("full".equals(assessment.getMode()) && !acceptedSlots.containsAll(MIN_FULL_EVIDENCE))) {
            return new EngineOutcome(
                    "BLOCKED_RESHOOT",
                    null,
                    artifacts,
                    List.of(),
                    qualityStatuses(qualityGate.qualityByImageId()),
                    Map.of(),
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
        OverallResult overallResult = "full".equals(assessment.getMode()) ? aggregator.aggregate(scoringStageResult.dimensionScores()) : null;
        String report = reportAssembler.assemble(assessment, overallResult, scoringStageResult.dimensionScores(), authenticityResult);
        artifacts.add(Map.of(
                "artifact_type", "authenticity",
                "artifact_key", "summary",
                "payload", Map.of("verdict", authenticityResult.verdict(), "confidence", authenticityResult.confidence())));
        artifacts.add(Map.of(
                "artifact_type", "status_dimensions",
                "artifact_key", "summary",
                "payload", statusPayload(scoringStageResult.dimensionScores())));
        String finalState = ("suspected_render".equals(authenticityResult.verdict()) || "suspected_stolen".equals(authenticityResult.verdict()))
                ? "BLOCKED_AUTHENTICITY" : "COMPLETED";
        return new EngineOutcome(
                finalState,
                report,
                artifacts,
                statusPayload(scoringStageResult.dimensionScores()),
                qualityStatuses(qualityGate.qualityByImageId()),
                measurementPayload(measurementStageResult.measurementsByImageId()),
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

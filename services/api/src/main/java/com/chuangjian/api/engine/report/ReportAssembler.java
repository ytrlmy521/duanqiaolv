package com.chuangjian.api.engine.report;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.OverallResult;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class ReportAssembler {

    private static final String DISCLAIMER = "本结果为辅助参考,非专业鉴定或法律依据。";

    private final ObjectMapper objectMapper;

    public ReportAssembler(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String assemble(Assessment assessment, OverallResult overallResult, List<DimensionScore> dimensionScores, AuthenticityResult authenticityResult) {
        Map<String, Object> payload = new LinkedHashMap<>();
        String reportType = reportTypeOf(assessment, overallResult, authenticityResult);
        payload.put("report_type", reportType);
        payload.put("detail", "summary");
        if ("full".equals(reportType) && overallResult != null) {
            Map<String, Object> overall = new LinkedHashMap<>();
            overall.put("score_range", Map.of(
                    "min", overallResult.scoreRange().min(),
                    "median", overallResult.scoreRange().median(),
                    "max", overallResult.scoreRange().max()));
            overall.put("tier", overallResult.tier());
            overall.put("confidence", overallResult.confidence());
            overall.put("hard_cap_triggered", overallResult.hardCapTriggered());
            overall.put("hard_cap_reason", overallResult.hardCapReason());
            payload.put("overall", overall);
        } else {
            payload.put("overall", Map.of());
        }
        payload.put("completeness", Map.of(
                "complete", "full".equals(reportType),
                "missing_slots", missingSlots(dimensionScores),
                "abstained_dimensions", dimensionScores.stream()
                        .filter(score -> "abstained".equals(score.status()))
                        .map(DimensionScore::dimension)
                        .toList()));
        payload.put("dimensions", "unauthentic".equals(reportType) ? List.of() : dimensionScores.stream().map(score -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("dimension", score.dimension());
            item.put("label", score.label());
            item.put("status", score.status());
            item.put("score_range", score.scoreRange() == null ? null : Map.of(
                    "min", score.scoreRange().min(),
                    "median", score.scoreRange().median(),
                    "max", score.scoreRange().max()));
            item.put("confidence", score.confidence());
            item.put("variance", score.variance());
            item.put("matched_tier", score.matchedTier());
            item.put("challenger_flag", score.challengerFlag());
            item.put("abstain_reason", score.abstainReason());
            item.put("evidence_boxes", score.evidenceBoxes().stream().map(box -> Map.of(
                    "image_id", box.imageId(),
                    "bbox", box.bbox(),
                    "note", box.note())).toList());
            return item;
        }).toList());
        payload.put("authenticity", Map.of("verdict", authenticityResult.verdict(), "confidence", authenticityResult.confidence()));
        payload.put("consumer_summary", Map.of(
                "headline", headlineOf(reportType, overallResult, authenticityResult),
                "improvement_tips", tipsOf(dimensionScores, reportType)));
        payload.put("disclaimer", DISCLAIMER);
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("报告序列化失败", exception);
        }
    }

    private String reportTypeOf(Assessment assessment, OverallResult overallResult, AuthenticityResult authenticityResult) {
        if ("suspected_render".equals(authenticityResult.verdict()) || "suspected_stolen".equals(authenticityResult.verdict())) {
            return "unauthentic";
        }
        if ("full".equals(assessment.getMode()) && overallResult != null) {
            return "full";
        }
        return "partial";
    }

    private List<String> missingSlots(List<DimensionScore> scores) {
        return scores.stream()
                .filter(score -> "abstained".equals(score.status()) && score.abstainReason() != null && score.abstainReason().startsWith("missing_slots:"))
                .flatMap(score -> List.of(score.abstainReason().substring("missing_slots:".length()).split(",")).stream())
                .filter(slot -> !slot.isBlank())
                .distinct()
                .toList();
    }

    private String headlineOf(String reportType, OverallResult overallResult, AuthenticityResult authenticityResult) {
        if ("unauthentic".equals(reportType)) {
            return "图像真实性存疑，当前不输出评分";
        }
        if (overallResult == null) {
            return "当前证据可支持部分维度评估";
        }
        return "综合档位为%s，建议结合分项细节查看".formatted(overallResult.tier());
    }

    private List<String> tipsOf(List<DimensionScore> scores, String reportType) {
        if ("unauthentic".equals(reportType)) {
            return List.of("建议改用现场实拍原图重新检测");
        }
        List<String> abstained = scores.stream()
                .filter(score -> "abstained".equals(score.status()))
                .map(score -> "补拍 %s 对应证据以解锁 %s".formatted(score.abstainReason(), score.label()))
                .toList();
        return abstained.isEmpty() ? List.of("优先关注低分项证据卡片，结合实物复核") : abstained;
    }
}

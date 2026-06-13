package com.chuangjian.api.engine.prompt;

import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.model.Dimension;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class PromptPack {

    public VlmDtos.VlmRequest passA(Dimension dimension, String slot, Map<String, Object> cvMeasurements, List<String> imageRefs, String model) {
        return new VlmDtos.VlmRequest(
                "passA@v0.1",
                model,
                0.1d,
                "你是门窗工艺观察员。只提取图中能直接看到的事实，不要下结论，不要脑补。",
                "图位: %s%n待观察特征: %s%nCV 客观测量: %s%n图像引用: %s%n请输出 JSON: {\"observations\":[{\"feature\":\"\",\"description\":\"\",\"visible\":true,\"image_region\":[0,0,0,0]}],\"image_quality_note\":\"\"}"
                        .formatted(slot, dimension.observableFeatures(), cvMeasurements, imageRefs),
                Map.of("dimension", dimension.code(), "slot", slot));
    }

    public VlmDtos.VlmRequest passB(Dimension dimension, Map<String, Object> observations, Map<String, Object> cvMeasurements, String model) {
        return new VlmDtos.VlmRequest(
                "passB@v0.1",
                model,
                0.4d,
                "你是门窗工艺评分员。只能依据事实清单和判据评分。事实不足必须 abstained。",
                "维度: %s %s%n分档判据: %s%n客观事实: %s%nCV 测量: %s%n请输出 JSON: {\"dimension\":\"%s\",\"status\":\"scored|abstained\",\"score\":0,\"matched_tier\":\"优秀|良好|一般|差\",\"evidence_refs\":[],\"abstain_reason\":null}"
                        .formatted(dimension.code(), dimension.name(), dimension.rubric(), observations, cvMeasurements, dimension.code()),
                Map.of("dimension", dimension.code()));
    }

    public VlmDtos.VlmRequest passC(Map<String, Object> observations, List<Map<String, Object>> passBScores, String model) {
        return new VlmDtos.VlmRequest(
                "passC@v0.1",
                model,
                0.1d,
                "你是评分稽核员。检查评分是否有事实支撑，不要补充新证据。",
                "事实清单: %s%n各维度评分: %s%n请输出 JSON: {\"reviews\":[{\"dimension\":\"\",\"supported\":true,\"missing_evidence\":\"\",\"action\":\"keep|revoke\"}]}"
                        .formatted(observations, passBScores),
                Map.of());
    }

    public VlmDtos.VlmRequest challenger(List<Map<String, Object>> scoredWithEvidence, String model) {
        return new VlmDtos.VlmRequest(
                "challenger@v0.1",
                model,
                0.2d,
                "你是挑刺的对抗评审。证据不足时宁可保守下修。",
                "维度评分+事实: %s%n请输出 JSON: {\"challenges\":[{\"dimension\":\"\",\"challenge\":\"\",\"evidence_strength\":\"strong|weak|none\",\"suggest_downgrade\":true,\"suggested_score\":0}]}"
                        .formatted(scoredWithEvidence),
                Map.of());
    }

    public VlmDtos.VlmRequest authenticity(List<String> imageRefs, String model) {
        return new VlmDtos.VlmRequest(
                "authenticity@v0.1",
                model,
                0.1d,
                "你是门窗图片真实性审核员。判断 real、suspected_render、suspected_stolen 或 uncertain。",
                "图像引用: %s%n请输出 JSON: {\"verdict\":\"real|suspected_render|suspected_stolen|uncertain\",\"confidence\":\"high|medium|low\",\"reason\":\"\"}"
                        .formatted(imageRefs),
                Map.of());
    }
}

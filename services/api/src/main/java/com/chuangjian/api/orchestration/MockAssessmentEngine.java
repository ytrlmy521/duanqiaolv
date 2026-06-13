package com.chuangjian.api.orchestration;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class MockAssessmentEngine {

    private final ObjectMapper objectMapper;

    public MockAssessmentEngine(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * 生成占位报告 JSON。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>根据 mode 决定 full 或 partial 报告类型</li>
     *   <li>构造符合契约的基础报告结构</li>
     *   <li>序列化为 JSON 字符串交给评测服务落库</li>
     * </ol>
     *
     * @param mode 评测模式
     * @return 报告 JSON
     */
    public String buildMockReport(String mode) {
        Map<String, Object> report = Map.of(
                "report_version", 1,
                "report_type", "full".equals(mode) ? "full" : "partial",
                "detail", "summary",
                "overall", "full".equals(mode) ? Map.of(
                        "score_range", Map.of("min", 75, "median", 79, "max", 83),
                        "tier", "良好",
                        "confidence", "high",
                        "hard_cap_triggered", false
                ) : Map.of(),
                "completeness", Map.of(
                        "complete", "full".equals(mode),
                        "missing_slots", List.of(),
                        "abstained_dimensions", List.of()
                ),
                "dimensions", List.of(),
                "authenticity", Map.of("verdict", "real", "confidence", "high"),
                "consumer_summary", Map.of(
                        "headline", "整体可靠,当前为占位报告",
                        "improvement_tips", List.of("后续计划 4 将替换为真实评测引擎")
                ),
                "disclaimer", "本结果为辅助参考,非专业鉴定或法律依据。"
        );
        try {
            return objectMapper.writeValueAsString(report);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("mock 报告序列化失败", exception);
        }
    }
}

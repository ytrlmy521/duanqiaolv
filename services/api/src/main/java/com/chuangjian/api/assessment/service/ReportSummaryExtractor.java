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
            JsonNode scoreRange = overall.path("score_range");
            if (scoreRange.isMissingNode() || scoreRange.isNull()) {
                return new Summary(reportType, null, null);
            }
            JsonNode median = scoreRange.path("median");
            if (median.isMissingNode() || median.isNull()) {
                return new Summary(reportType, null, null);
            }
            String tier = overall.path("tier").isMissingNode() || overall.path("tier").isNull()
                    ? null
                    : overall.path("tier").asText();
            Integer score = median.asInt();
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

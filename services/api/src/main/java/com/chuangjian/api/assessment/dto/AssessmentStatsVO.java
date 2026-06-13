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

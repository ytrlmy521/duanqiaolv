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

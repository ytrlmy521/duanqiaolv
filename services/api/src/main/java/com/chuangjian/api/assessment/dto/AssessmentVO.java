package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@Builder
public class AssessmentVO {

    @JsonProperty("assessment_id")
    private String assessmentId;

    @JsonProperty("mode")
    private String mode;

    @JsonProperty("state")
    private String state;

    @JsonProperty("label")
    private String label;

    @JsonProperty("report_version")
    private Integer reportVersion;

    @JsonProperty("collect_progress")
    private CollectProgressVO collectProgress;

    @JsonProperty("created_at")
    private OffsetDateTime createdAt;

    @JsonProperty("completed_at")
    private OffsetDateTime completedAt;
}

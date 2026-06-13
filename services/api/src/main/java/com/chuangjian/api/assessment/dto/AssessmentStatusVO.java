package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class AssessmentStatusVO {

    @JsonProperty("assessment_id")
    private String assessmentId;

    @JsonProperty("state")
    private String state;

    @JsonProperty("current_stage")
    private String currentStage;

    @JsonProperty("progress")
    private Integer progress;

    @JsonProperty("eta_seconds")
    private Integer etaSeconds;

    @JsonProperty("next_poll_ms")
    private Integer nextPollMs;

    @JsonProperty("dimensions")
    private List<Map<String, String>> dimensions;

    @JsonProperty("quota_reservation")
    private String quotaReservation;

    @JsonProperty("result_ready")
    private Boolean resultReady;

    @JsonProperty("failure_reason")
    private String failureReason;

    @JsonProperty("retryable")
    private Boolean retryable;
}

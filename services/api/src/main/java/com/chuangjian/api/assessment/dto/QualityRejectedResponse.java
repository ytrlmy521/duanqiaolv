package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Value;

import java.util.List;

@Value
@Builder
public class QualityRejectedResponse {

    @JsonProperty("code")
    String code;

    @JsonProperty("assessment_id")
    String assessmentId;

    @JsonProperty("blocked_slots")
    List<String> blockedSlots;

    @JsonProperty("details")
    List<QualityRejectedDetailVO> details;

    @Value
    @Builder
    public static class QualityRejectedDetailVO {

        @JsonProperty("image_id")
        String imageId;

        @JsonProperty("slot")
        String slot;

        @JsonProperty("failed_checks")
        List<String> failedChecks;

        @JsonProperty("reshoot_hint")
        String reshootHint;

        @JsonProperty("can_retry")
        Boolean canRetry;
    }
}

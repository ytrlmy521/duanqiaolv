package com.chuangjian.api.auth.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@Builder
public class RecentAssessmentSummaryVO {

    @JsonProperty("assessment_id")
    private String assessmentId;

    @JsonProperty("label")
    private String label;

    @JsonProperty("tier")
    private String tier;

    @JsonProperty("score")
    private Integer score;

    @JsonProperty("date")
    private OffsetDateTime date;

    @JsonProperty("imgs")
    private Integer imgs;
}

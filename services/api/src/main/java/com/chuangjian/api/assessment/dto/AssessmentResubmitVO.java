package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class AssessmentResubmitVO {

    @JsonProperty("assessment_id")
    private String assessmentId;

    @JsonProperty("report_version")
    private Integer reportVersion;

    @JsonProperty("state")
    private String state;

    @JsonProperty("newly_unlocked_dimensions")
    private List<String> newlyUnlockedDimensions;

    @JsonProperty("charged")
    private Boolean charged;
}

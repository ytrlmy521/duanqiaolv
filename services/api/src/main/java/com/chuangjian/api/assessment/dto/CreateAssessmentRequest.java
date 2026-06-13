package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateAssessmentRequest {

    @NotBlank
    @JsonProperty("mode")
    private String mode;

    @JsonProperty("label")
    private String label;
}

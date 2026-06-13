package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class RegisterImageRequest {

    @NotBlank
    @JsonProperty("object_key")
    private String objectKey;

    @JsonProperty("slot")
    private String slot;
}

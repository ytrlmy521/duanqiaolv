package com.chuangjian.api.assessment.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 重命名评测请求体。
 */
@Data
public class RenameAssessmentRequest {

    @NotBlank
    private String label;
}

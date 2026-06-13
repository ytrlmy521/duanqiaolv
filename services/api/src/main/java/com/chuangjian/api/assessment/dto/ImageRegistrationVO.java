package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ImageRegistrationVO {

    @JsonProperty("image_id")
    private String imageId;

    @JsonProperty("slot")
    private String slot;

    @JsonProperty("upload_status")
    private String uploadStatus;

    @JsonProperty("quality_status")
    private String qualityStatus;

    @JsonProperty("detect_slot_status")
    private String detectSlotStatus;

    @JsonProperty("selected_for_measurement")
    private Boolean selectedForMeasurement;
}

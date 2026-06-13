package com.chuangjian.api.engine.client;

import com.fasterxml.jackson.annotation.JsonProperty;

/** CV 服务请求/响应值对象，对齐 contracts/cv-service.yaml。 */
public final class CvDtos {

    private CvDtos() {
    }

    public record Sharpness(@JsonProperty("score") double score, @JsonProperty("passed") boolean passed) {
    }

    public record Occlusion(@JsonProperty("detected") boolean detected) {
    }

    public record QualityChecks(
            @JsonProperty("sharpness") Sharpness sharpness,
            @JsonProperty("exposure") String exposure,
            @JsonProperty("occlusion") Occlusion occlusion,
            @JsonProperty("subject_present") boolean subjectPresent,
            @JsonProperty("resolution_ok") boolean resolutionOk) {
    }

    public record CvQualityResult(
            @JsonProperty("image_id") String imageId,
            @JsonProperty("passed") boolean passed,
            @JsonProperty("checks") QualityChecks checks,
            @JsonProperty("action") String action,
            @JsonProperty("reshoot_hint") String reshootHint) {
    }

    public record CvMeasurements(
            @JsonProperty("visible_frame_to_glass_ratio") Double visibleFrameToGlassRatio,
            @JsonProperty("corner_glue_line_width_px") Double cornerGlueLineWidthPx,
            @JsonProperty("corner_glue_line_width_mm") Double cornerGlueLineWidthMm,
            @JsonProperty("step_misalignment_px") Double stepMisalignmentPx,
            @JsonProperty("drainage_open_holes_detected") Integer drainageOpenHolesDetected,
            @JsonProperty("balance_cap_detected") Boolean balanceCapDetected) {
    }

    public record CvMeasureResult(
            @JsonProperty("image_id") String imageId,
            @JsonProperty("measurements") CvMeasurements measurements) {
    }
}

package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("assessment_image")
public class AssessmentImage {

    @TableId
    private String imageId;

    private String assessmentId;

    private String slot;

    private String objectKey;

    private String uploadStatus;

    private String qualityStatus;

    private String detectSlotStatus;

    private Boolean selectedForMeasurement;

    private String measurements;

    private OffsetDateTime createdAt;
}

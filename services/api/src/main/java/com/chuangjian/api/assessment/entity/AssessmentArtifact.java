package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("assessment_artifact")
public class AssessmentArtifact {

    @TableId
    private String artifactId;

    private String assessmentId;

    private String artifactType;

    private String artifactKey;

    private String payload;

    private Integer reportVersion;

    private OffsetDateTime createdAt;
}

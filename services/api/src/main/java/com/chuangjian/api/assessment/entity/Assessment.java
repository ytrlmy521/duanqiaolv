package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("assessment")
public class Assessment {

    @TableId
    private String assessmentId;

    private String ownerType;

    private String ownerId;

    private String mode;

    private String state;

    private String label;

    private Integer reportVersion;

    private String report;

    private OffsetDateTime createdAt;

    private OffsetDateTime completedAt;
}

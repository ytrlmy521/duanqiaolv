package com.chuangjian.api.assessment.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("report_share")
public class ReportShare {

    @TableId
    private String shareId;
    private String assessmentId;
    private String ownerType;
    private String ownerId;
    private String permission;
    private OffsetDateTime expiresAt;
    private OffsetDateTime createdAt;
}

package com.chuangjian.api.quota.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("quota_account")
public class QuotaAccount {

    @TableId
    private String ownerType;

    private String ownerId;

    private Integer freeRemaining;

    private OffsetDateTime freeResetAt;

    private Integer paidBalance;
}

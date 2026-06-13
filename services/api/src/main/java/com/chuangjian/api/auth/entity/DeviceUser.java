package com.chuangjian.api.auth.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("device_user")
public class DeviceUser {

    @TableId
    private String deviceUserId;

    private String migratedTo;

    private OffsetDateTime createdAt;
}

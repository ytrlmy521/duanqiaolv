package com.chuangjian.api.auth.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("app_user")
public class AppUser {

    @TableId
    private String userId;

    private String phone;

    private String wechatUnionid;

    private OffsetDateTime createdAt;
}

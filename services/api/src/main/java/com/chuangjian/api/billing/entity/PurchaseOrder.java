package com.chuangjian.api.billing.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("purchase_order")
public class PurchaseOrder {

    @TableId
    private String orderId;

    private String ownerType;

    private String ownerId;

    private String productId;

    private String channel;

    private Integer amountFen;

    private Integer credits;

    private String status;

    private String outTradeNo;

    private OffsetDateTime paidAt;

    private OffsetDateTime createdAt;
}

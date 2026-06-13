package com.chuangjian.api.quota.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("wallet_txn")
public class WalletTxn {

    @TableId
    private String txnId;

    private String ownerType;

    private String ownerId;

    private String type;

    private Integer amount;

    private String refAssessment;

    private OffsetDateTime createdAt;
}

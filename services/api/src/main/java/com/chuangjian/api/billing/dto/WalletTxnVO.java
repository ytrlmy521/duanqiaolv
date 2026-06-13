package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

import java.time.OffsetDateTime;

@Builder
public record WalletTxnVO(
        @JsonProperty("txn_id")
        String txnId,
        @JsonProperty("type")
        String type,
        @JsonProperty("amount")
        Integer amount,
        @JsonProperty("ref_assessment")
        String refAssessment,
        @JsonProperty("created_at")
        OffsetDateTime createdAt
) {
}

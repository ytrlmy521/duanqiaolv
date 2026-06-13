package com.chuangjian.api.quota.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@Builder
public class QuotaVO {

    @JsonProperty("free_remaining")
    private Integer freeRemaining;

    @JsonProperty("free_reset_at")
    private OffsetDateTime freeResetAt;

    @JsonProperty("paid_balance")
    private Integer paidBalance;

    @JsonProperty("reserved_count")
    private Integer reservedCount;
}

package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

@Builder
public record ProductVO(
        @JsonProperty("product_id")
        String productId,
        @JsonProperty("title")
        String title,
        @JsonProperty("credits")
        Integer credits,
        @JsonProperty("amount_fen")
        Integer amountFen
) {
}

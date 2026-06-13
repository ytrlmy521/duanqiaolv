package com.chuangjian.api.billing.dto;

import com.chuangjian.api.infra.PaymentDtos;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

@Builder
public record OrderVO(
        @JsonProperty("order_id")
        String orderId,
        @JsonProperty("status")
        String status,
        @JsonProperty("product_id")
        String productId,
        @JsonProperty("channel")
        String channel,
        @JsonProperty("amount_fen")
        Integer amountFen,
        @JsonProperty("credits")
        Integer credits,
        @JsonProperty("pay_params")
        PaymentDtos.PayParams payParams
) {
}

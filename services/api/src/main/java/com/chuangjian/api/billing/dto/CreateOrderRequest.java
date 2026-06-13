package com.chuangjian.api.billing.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateOrderRequest {

    @NotBlank
    @JsonProperty("product_id")
    private String productId;

    @NotBlank
    @JsonProperty("channel")
    private String channel;
}

package com.chuangjian.api.infra;

import java.util.Map;

public final class PaymentDtos {

    private PaymentDtos() {
    }

    public record PayParams(Map<String, Object> params) {
    }

    public record PaymentVerifyResult(String outTradeNo, boolean success) {
    }
}

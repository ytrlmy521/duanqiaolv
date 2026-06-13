package com.chuangjian.api.infra;

public interface PaymentClient {

    PaymentDtos.PayParams prepay(String channel, String orderId, String outTradeNo, int amountFen);

    PaymentDtos.PaymentVerifyResult verify(String channel, String rawBody);
}

package com.chuangjian.api.infra;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class MockPaymentClient implements PaymentClient {

    private final ObjectMapper objectMapper;

    public MockPaymentClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public PaymentDtos.PayParams prepay(String channel, String orderId, String outTradeNo, int amountFen) {
        return new PaymentDtos.PayParams(Map.of(
                "channel", channel,
                "order_id", orderId,
                "out_trade_no", outTradeNo,
                "amount_fen", amountFen,
                "mock", true));
    }

    @Override
    public PaymentDtos.PaymentVerifyResult verify(String channel, String rawBody) {
        try {
            JsonNode node = objectMapper.readTree(rawBody);
            return new PaymentDtos.PaymentVerifyResult(
                    node.path("out_trade_no").asText(),
                    node.path("success").asBoolean(false));
        } catch (Exception exception) {
            throw new IllegalArgumentException("非法支付回调报文", exception);
        }
    }
}

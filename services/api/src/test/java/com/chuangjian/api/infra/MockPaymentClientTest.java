package com.chuangjian.api.infra;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class MockPaymentClientTest {

    private final MockPaymentClient client = new MockPaymentClient(new ObjectMapper());

    @Test
    void prepayReturnsParamsCarryingOutTradeNo() {
        PaymentDtos.PayParams params = client.prepay("wechat", "ord_1", "wx_trade_1", 1990);
        assertThat(params.params().get("out_trade_no")).isEqualTo("wx_trade_1");
    }

    @Test
    void verifyParsesSuccessfulCallback() {
        String body = "{\"out_trade_no\":\"wx_trade_1\",\"success\":true}";
        PaymentDtos.PaymentVerifyResult result = client.verify("wechat", body);
        assertThat(result.outTradeNo()).isEqualTo("wx_trade_1");
        assertThat(result.success()).isTrue();
    }

    @Test
    void verifyParsesFailedCallback() {
        String body = "{\"out_trade_no\":\"wx_trade_2\",\"success\":false}";
        PaymentDtos.PaymentVerifyResult result = client.verify("wechat", body);
        assertThat(result.success()).isFalse();
    }
}

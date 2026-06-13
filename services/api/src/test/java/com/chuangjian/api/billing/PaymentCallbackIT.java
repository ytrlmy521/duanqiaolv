package com.chuangjian.api.billing;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PaymentCallbackIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void callbackIsIdempotentAndCreditsOnce() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));

        Map<?, ?> order = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "p10", "channel", "wechat"), headers), Map.class).getBody();
        Map<?, ?> payParams = (Map<?, ?>) order.get("pay_params");
        String outTradeNo = String.valueOf(payParams.get("params") != null
                ? ((Map<?, ?>) payParams.get("params")).get("out_trade_no")
                : payParams.get("out_trade_no"));

        Map<String, Object> callbackBody = Map.of("out_trade_no", outTradeNo, "success", true);
        assertThat(http.postForEntity("/payments/callback/wechat", callbackBody, String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(http.postForEntity("/payments/callback/wechat", callbackBody, String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);

        Map<?, ?> me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        Map<?, ?> quota = (Map<?, ?>) me.get("quota");
        assertThat(quota.get("paid_balance")).isEqualTo(10);

        List<?> txns = http.exchange("/wallet/transactions", HttpMethod.GET, new HttpEntity<>(headers), List.class).getBody();
        long purchaseCount = txns.stream()
                .map(Map.class::cast)
                .filter(txn -> "topup".equals(txn.get("type")))
                .count();
        assertThat(purchaseCount).isEqualTo(1);
    }
}

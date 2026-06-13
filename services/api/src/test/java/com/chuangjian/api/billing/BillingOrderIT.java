package com.chuangjian.api.billing;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class BillingOrderIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders authHeaders;

    @BeforeEach
    void login() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        authHeaders = new HttpHeaders();
        authHeaders.setBearerAuth(String.valueOf(anon.get("access_token")));
    }

    /**
     * GET /products 返回种子数据中的两个商品（p10 / p50），字段齐全。
     */
    @Test
    void listProductsReturnsSeedData() {
        ResponseEntity<List> response = http.exchange("/products", HttpMethod.GET,
                new HttpEntity<>(authHeaders), List.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        List<?> products = response.getBody();
        assertThat(products).hasSize(2);

        Map<?, ?> first = (Map<?, ?>) products.get(0);
        assertThat(first.get("product_id")).isEqualTo("p10");
        assertThat(first.get("credits")).isEqualTo(10);
        assertThat(first.get("amount_fen")).isEqualTo(1990);
        assertThat(first.get("title")).isNotNull();

        Map<?, ?> second = (Map<?, ?>) products.get(1);
        assertThat(second.get("product_id")).isEqualTo("p50");
        assertThat(second.get("credits")).isEqualTo(50);
    }

    /**
     * POST /orders 使用不存在的 product_id → 404 NOT_FOUND。
     */
    @Test
    void createOrderUnknownProductReturns404() {
        ResponseEntity<Map> response = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "p_nonexistent", "channel", "wechat"), authHeaders),
                Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().get("code")).isEqualTo("NOT_FOUND");
    }

    /**
     * POST /orders 成功下单后返回订单 ID 与支付参数。
     */
    @Test
    void createOrderSuccessReturnsPayParams() {
        ResponseEntity<Map> response = http.exchange("/orders", HttpMethod.POST,
                new HttpEntity<>(Map.of("product_id", "p10", "channel", "wechat"), authHeaders),
                Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Map<?, ?> body = response.getBody();
        assertThat(body.get("order_id")).isNotNull();
        assertThat(body.get("product_id")).isEqualTo("p10");
        assertThat(body.get("pay_params")).isNotNull();
    }
}

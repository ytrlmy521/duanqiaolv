package com.chuangjian.api.auth;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {"ratelimit.sms-per-hour=2"})
class AuthRateLimitIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void smsCodeRateLimited() {
        String phone = "13800000001";
        Map body = Map.of("phone", phone);
        assertThat(http.postForEntity("/auth/sms-code", body, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(http.postForEntity("/auth/sms-code", body, String.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        ResponseEntity<Map> third = http.postForEntity("/auth/sms-code", body, Map.class);
        assertThat(third.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(third.getBody().get("code")).isEqualTo("SMS_RATE_LIMITED");
    }
}

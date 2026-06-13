package com.chuangjian.api.auth;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AuthFlowIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void anonymousLoginThenGetMe() {
        ResponseEntity<Map> anonymous = http.postForEntity("/auth/anonymous", null, Map.class);
        assertThat(anonymous.getBody()).isNotNull();
        String accessToken = (String) anonymous.getBody().get("access_token");
        assertThat(accessToken).isNotBlank();

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);
        ResponseEntity<Map> me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class);

        assertThat(me.getStatusCode().is2xxSuccessful()).isTrue();
    }
}

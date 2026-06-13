package com.chuangjian.api.common;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TokenServiceTest {

    private final TokenService tokenService = new TokenService("test-secret");

    @Test
    void issueAndParseRoundTrip() {
        String token = tokenService.issueAccess("device", "dev_1");
        AuthContext authContext = tokenService.parse(token);
        assertThat(authContext.subjectType()).isEqualTo("device");
        assertThat(authContext.subjectId()).isEqualTo("dev_1");
    }
}

package com.chuangjian.api.infra;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Import(RedisInfraITConfig.class)
@TestPropertySource(properties = {
        "spring.flyway.enabled=false",
        "app.worker.enabled=false"
})
class RedisRateLimiterIT {

    @Autowired
    private RedisRateLimiter rateLimiter;

    @Test
    void acquireUpToLimitThenBlocked() {
        String key = "it:rl:" + System.nanoTime();

        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(key, 3, 3600)).isFalse();
    }

    @Test
    void differentKeysAreIndependent() {
        String keyA = "it:rl:a:" + System.nanoTime();
        String keyB = "it:rl:b:" + System.nanoTime();

        assertThat(rateLimiter.tryAcquire(keyA, 1, 3600)).isTrue();
        assertThat(rateLimiter.tryAcquire(keyA, 1, 3600)).isFalse();
        assertThat(rateLimiter.tryAcquire(keyB, 1, 3600)).isTrue();
    }
}

package com.chuangjian.api.infra;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class InMemoryRateLimiterTest {

    private final RateLimiter limiter = new AbstractApiIT.InMemoryRateLimiter();

    @Test
    void allowsUpToLimitThenBlocks() {
        for (int i = 0; i < 3; i++) {
            assertThat(limiter.tryAcquire("k1", 3, 3600)).isTrue();
        }
        assertThat(limiter.tryAcquire("k1", 3, 3600)).isFalse();
    }

    @Test
    void separateKeysCountIndependently() {
        assertThat(limiter.tryAcquire("a", 1, 3600)).isTrue();
        assertThat(limiter.tryAcquire("a", 1, 3600)).isFalse();
        assertThat(limiter.tryAcquire("b", 1, 3600)).isTrue();
    }
}

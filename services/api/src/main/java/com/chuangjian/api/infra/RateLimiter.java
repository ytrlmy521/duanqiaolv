package com.chuangjian.api.infra;

public interface RateLimiter {

    boolean tryAcquire(String key, int limit, int windowSeconds);
}

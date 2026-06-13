package com.chuangjian.api.infra;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class RedisQuotaReservationStore implements QuotaReservationStore {

    private static final String RESERVE_SCRIPT = """
            local current = tonumber(redis.call('GET', KEYS[1]) or '0')
            local available = tonumber(ARGV[1])
            if current >= available then
              return 0
            end
            redis.call('INCR', KEYS[1])
            return 1
            """;

    private final StringRedisTemplate stringRedisTemplate;
    private final DefaultRedisScript<Long> reserveScript;

    public RedisQuotaReservationStore(StringRedisTemplate stringRedisTemplate) {
        this.stringRedisTemplate = stringRedisTemplate;
        this.reserveScript = new DefaultRedisScript<>(RESERVE_SCRIPT, Long.class);
    }

    @Override
    public boolean tryReserve(String ownerType, String ownerId, int availableCredits) {
        Long result = stringRedisTemplate.execute(reserveScript, List.of(key(ownerType, ownerId)), String.valueOf(availableCredits));
        return result != null && result == 1L;
    }

    @Override
    public void confirm(String ownerType, String ownerId) {
        decrement(ownerType, ownerId);
    }

    @Override
    public void release(String ownerType, String ownerId) {
        decrement(ownerType, ownerId);
    }

    @Override
    public int reservedCount(String ownerType, String ownerId) {
        String value = stringRedisTemplate.opsForValue().get(key(ownerType, ownerId));
        return value == null ? 0 : Integer.parseInt(value);
    }

    private void decrement(String ownerType, String ownerId) {
        Long current = stringRedisTemplate.opsForValue().decrement(key(ownerType, ownerId));
        if (current != null && current < 0) {
            stringRedisTemplate.opsForValue().set(key(ownerType, ownerId), "0");
        }
    }

    private String key(String ownerType, String ownerId) {
        return "quota:reserved:" + ownerType + ":" + ownerId;
    }
}

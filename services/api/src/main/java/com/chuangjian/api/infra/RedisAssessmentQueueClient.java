package com.chuangjian.api.infra;

import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class RedisAssessmentQueueClient implements AssessmentQueueClient {

    public static final String STREAM_KEY = "assess:stream";
    public static final String GROUP_NAME = "api-workers";

    private final StringRedisTemplate stringRedisTemplate;

    public RedisAssessmentQueueClient(StringRedisTemplate stringRedisTemplate) {
        this.stringRedisTemplate = stringRedisTemplate;
    }

    @Override
    public void enqueue(Map<String, String> payload) {
        stringRedisTemplate.opsForStream().add(MapRecord.create(STREAM_KEY, payload));
    }

    /**
     * 确保 Redis Stream 消费组存在。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>先补一个占位消息，避免空 stream 无法建组</li>
     *   <li>尝试创建消费组并从头开始消费</li>
     *   <li>若消费组已存在，则忽略重复创建异常</li>
     * </ol>
     */
    public void ensureConsumerGroup() {
        if (Boolean.FALSE.equals(stringRedisTemplate.hasKey(STREAM_KEY))) {
            stringRedisTemplate.opsForStream().add(MapRecord.create(STREAM_KEY, Map.of("_init", "1")));
        }
        try {
            stringRedisTemplate.opsForStream().createGroup(STREAM_KEY, ReadOffset.from("0-0"), GROUP_NAME);
        } catch (Exception ignored) {
            // 消费组已存在时静默忽略
        }
    }

    @Override
    public List<Map<String, String>> pendingRecords() {
        return List.of();
    }
}

package com.chuangjian.api.infra;

import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
public class RedisAssessmentQueueClient implements AssessmentQueueClient {

    public static final String STREAM_KEY = "assess:stream";

    private final StringRedisTemplate stringRedisTemplate;

    public RedisAssessmentQueueClient(StringRedisTemplate stringRedisTemplate) {
        this.stringRedisTemplate = stringRedisTemplate;
    }

    @Override
    public void enqueue(Map<String, String> payload) {
        stringRedisTemplate.opsForStream().add(MapRecord.create(STREAM_KEY, payload));
    }

    @Override
    public List<Map<String, String>> pendingRecords() {
        return List.of();
    }
}

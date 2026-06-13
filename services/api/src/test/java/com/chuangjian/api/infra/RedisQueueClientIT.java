package com.chuangjian.api.infra;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.connection.stream.Consumer;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.connection.stream.StreamReadOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.TestPropertySource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Import(RedisInfraITConfig.class)
@TestPropertySource(properties = {
        "spring.flyway.enabled=false",
        "app.worker.enabled=false"
})
class RedisQueueClientIT {

    @Autowired
    private RedisAssessmentQueueClient queueClient;

    @Autowired
    private StringRedisTemplate stringRedisTemplate;

    @BeforeEach
    void setUp() {
        stringRedisTemplate.delete(RedisAssessmentQueueClient.STREAM_KEY);
        queueClient.ensureConsumerGroup();
    }

    @Test
    void enqueueThenConsumerGroupCanRead() {
        queueClient.enqueue(Map.of(
                "assessment_id", "assess-redis-it-001",
                "owner_type", "device",
                "owner_id", "device-001"));

        MapRecord<String, Object, Object> record = readRealRecord();
        assertThat(record.getValue().get("assessment_id")).isEqualTo("assess-redis-it-001");

        stringRedisTemplate.opsForStream().acknowledge(
                RedisAssessmentQueueClient.STREAM_KEY,
                RedisAssessmentQueueClient.GROUP_NAME,
                record.getId());

        assertThat(stringRedisTemplate.opsForStream()
                .pending(RedisAssessmentQueueClient.STREAM_KEY, RedisAssessmentQueueClient.GROUP_NAME)
                .getTotalPendingMessages()).isZero();
    }

    @Test
    void ensureConsumerGroupIsIdempotent() {
        queueClient.ensureConsumerGroup();
        queueClient.ensureConsumerGroup();
    }

    private MapRecord<String, Object, Object> readRealRecord() {
        for (int i = 0; i < 2; i++) {
            List<MapRecord<String, Object, Object>> records = stringRedisTemplate.opsForStream().read(
                    Consumer.from(RedisAssessmentQueueClient.GROUP_NAME, "test-consumer"),
                    StreamReadOptions.empty().count(1),
                    StreamOffset.create(RedisAssessmentQueueClient.STREAM_KEY, ReadOffset.lastConsumed()));
            assertThat(records).isNotNull().isNotEmpty();
            MapRecord<String, Object, Object> record = records.get(0);
            if (!"1".equals(String.valueOf(record.getValue().get("_init")))) {
                return record;
            }
            stringRedisTemplate.opsForStream().acknowledge(
                    RedisAssessmentQueueClient.STREAM_KEY,
                    RedisAssessmentQueueClient.GROUP_NAME,
                    record.getId());
        }
        throw new AssertionError("未读取到真实队列消息");
    }
}

package com.chuangjian.api.orchestration;

import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.infra.RedisAssessmentQueueClient;
import jakarta.annotation.PostConstruct;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.connection.stream.Consumer;
import org.springframework.data.redis.connection.stream.MapRecord;
import org.springframework.data.redis.connection.stream.ReadOffset;
import org.springframework.data.redis.connection.stream.StreamOffset;
import org.springframework.data.redis.connection.stream.StreamReadOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
@EnableScheduling
@ConditionalOnProperty(prefix = "app.worker", name = "enabled", havingValue = "true")
public class AssessmentQueuePoller {

    private static final String CONSUMER_NAME = "api-0";

    private final StringRedisTemplate stringRedisTemplate;
    private final AssessmentWorker assessmentWorker;
    private final RedisAssessmentQueueClient queueClient;

    public AssessmentQueuePoller(StringRedisTemplate stringRedisTemplate,
                                 AssessmentWorker assessmentWorker,
                                 RedisAssessmentQueueClient queueClient,
                                 AppProperties appProperties) {
        this.stringRedisTemplate = stringRedisTemplate;
        this.assessmentWorker = assessmentWorker;
        this.queueClient = queueClient;
    }

    @PostConstruct
    void init() {
        queueClient.ensureConsumerGroup();
    }

    /**
     * 轮询 Redis Stream 消费组并处理一条消息。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>从消费组读取一条尚未确认的消息</li>
     *   <li>交给 worker 推进评测状态机</li>
     *   <li>处理完成后发送 XACK，避免消息留在 pending 列表</li>
     * </ol>
     *
     * @return 无返回值
     */
    @Scheduled(fixedDelay = 1000L)
    public void pollOnce() {
        List<MapRecord<String, Object, Object>> records = stringRedisTemplate.opsForStream().read(
                Consumer.from(RedisAssessmentQueueClient.GROUP_NAME, CONSUMER_NAME),
                StreamReadOptions.empty().count(1),
                StreamOffset.create(RedisAssessmentQueueClient.STREAM_KEY, ReadOffset.lastConsumed()));
        if (records == null || records.isEmpty()) {
            return;
        }
        MapRecord<String, Object, Object> record = records.get(0);
        if ("1".equals(String.valueOf(record.getValue().get("_init")))) {
            stringRedisTemplate.opsForStream().acknowledge(
                    RedisAssessmentQueueClient.STREAM_KEY,
                    RedisAssessmentQueueClient.GROUP_NAME,
                    record.getId());
            return;
        }
        Map<String, String> payload = Map.of(
                "assessment_id", String.valueOf(record.getValue().get("assessment_id")),
                "owner_type", String.valueOf(record.getValue().get("owner_type")),
                "owner_id", String.valueOf(record.getValue().get("owner_id"))
        );
        try {
            assessmentWorker.processOne(payload);
        } finally {
            stringRedisTemplate.opsForStream().acknowledge(
                    RedisAssessmentQueueClient.STREAM_KEY,
                    RedisAssessmentQueueClient.GROUP_NAME,
                    record.getId());
        }
    }
}

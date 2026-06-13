package com.chuangjian.api.orchestration;

import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.infra.RedisAssessmentQueueClient;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.Range;
import org.springframework.data.redis.connection.stream.MapRecord;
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

    private final StringRedisTemplate stringRedisTemplate;
    private final AssessmentWorker assessmentWorker;

    public AssessmentQueuePoller(StringRedisTemplate stringRedisTemplate, AssessmentWorker assessmentWorker, AppProperties appProperties) {
        this.stringRedisTemplate = stringRedisTemplate;
        this.assessmentWorker = assessmentWorker;
    }

    /**
     * 轮询 Redis Stream 并处理一条消息。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>从 Stream 头部读取一条未处理消息</li>
     *   <li>交给 worker 推进评测状态机</li>
     *   <li>处理完成后删除消息避免重复消费</li>
     * </ol>
     *
     * @return 无返回值
     */
    @Scheduled(fixedDelay = 1000L)
    public void pollOnce() {
        List<MapRecord<String, Object, Object>> records = stringRedisTemplate.opsForStream()
                .range(RedisAssessmentQueueClient.STREAM_KEY, Range.unbounded());
        if (records == null || records.isEmpty()) {
            return;
        }
        MapRecord<String, Object, Object> record = records.get(0);
        Map<String, String> payload = Map.of(
                "assessment_id", String.valueOf(record.getValue().get("assessment_id")),
                "owner_type", String.valueOf(record.getValue().get("owner_type")),
                "owner_id", String.valueOf(record.getValue().get("owner_id"))
        );
        assessmentWorker.processOne(payload);
        stringRedisTemplate.opsForStream().delete(RedisAssessmentQueueClient.STREAM_KEY, record.getId());
    }
}

package com.chuangjian.api;

import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.common.AppProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.chuangjian.api.infra.AssessmentQueueClient;
import com.chuangjian.api.infra.MockOssStsService;
import com.chuangjian.api.infra.OssStsService;
import com.chuangjian.api.infra.QuotaReservationStore;
import com.chuangjian.api.infra.RateLimiter;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(AbstractApiIT.TestInfraConfiguration.class)
public abstract class AbstractApiIT {

    @TestConfiguration
    static class TestInfraConfiguration {

        @Bean
        @Primary
        QuotaReservationStore quotaReservationStore() {
            return new InMemoryQuotaReservationStore();
        }

        @Bean
        @Primary
        AssessmentQueueClient assessmentQueueClient() {
            return new InMemoryAssessmentQueueClient();
        }

        @Bean
        @Primary
        CvClient cvClient() {
            return new StubCvClient();
        }

        @Bean
        @Primary
        VlmClient vlmClient(ObjectMapper objectMapper) {
            return new StubVlmClient(objectMapper);
        }

        @Bean
        @Primary
        RateLimiter rateLimiter() {
            return new InMemoryRateLimiter();
        }

        @Bean
        @Primary
        OssStsService ossStsService(AppProperties appProperties) {
            return new MockOssStsService(appProperties);
        }
    }

    static class InMemoryQuotaReservationStore implements QuotaReservationStore {
        private final ConcurrentHashMap<String, AtomicInteger> reservations = new ConcurrentHashMap<>();

        @Override
        public boolean tryReserve(String ownerType, String ownerId, int availableCredits) {
            String key = ownerType + ":" + ownerId;
            AtomicInteger counter = reservations.computeIfAbsent(key, ignored -> new AtomicInteger(0));
            while (true) {
                int current = counter.get();
                if (current >= availableCredits) {
                    return false;
                }
                if (counter.compareAndSet(current, current + 1)) {
                    return true;
                }
            }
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
            return reservations.getOrDefault(ownerType + ":" + ownerId, new AtomicInteger(0)).get();
        }

        private void decrement(String ownerType, String ownerId) {
            String key = ownerType + ":" + ownerId;
            reservations.computeIfAbsent(key, ignored -> new AtomicInteger(0))
                    .updateAndGet(current -> Math.max(current - 1, 0));
        }
    }

    static class InMemoryAssessmentQueueClient implements AssessmentQueueClient {
        private final List<Map<String, String>> records = new ArrayList<>();

        @Override
        public void enqueue(Map<String, String> payload) {
            records.add(payload);
        }

        @Override
        public List<Map<String, String>> pendingRecords() {
            return List.copyOf(records);
        }
    }

    public static class InMemoryRateLimiter implements RateLimiter {
        private final ConcurrentHashMap<String, Integer> counts = new ConcurrentHashMap<>();

        @Override
        public boolean tryAcquire(String key, int limit, int windowSeconds) {
            int current = counts.merge(key, 1, Integer::sum);
            return current <= limit;
        }
    }

    static class StubCvClient implements CvClient {

        @Override
        public CvDtos.CvQualityResult qualityCheck(String imageRef) {
            boolean rejected = imageRef.toUpperCase().contains("BLUR");
            return new CvDtos.CvQualityResult(
                    imageRef,
                    !rejected,
                    new CvDtos.QualityChecks(
                            new CvDtos.Sharpness(rejected ? 0.21d : 0.88d, !rejected),
                            "ok",
                            new CvDtos.Occlusion(false),
                            true,
                            true),
                    rejected ? "reject_reshoot" : "accept",
                    rejected ? "请保持拼角清晰并重新拍摄" : "");
        }

        @Override
        public CvDtos.CvMeasureResult measure(String imageRef, String slot) {
            CvDtos.CvMeasurements measurements = switch (slot) {
                case "OVERALL" -> new CvDtos.CvMeasurements(0.31d, null, null, null, null, null);
                case "CORNER" -> new CvDtos.CvMeasurements(null, 9.6d, 0.8d, 1.5d, null, null);
                case "DRAINAGE" -> new CvDtos.CvMeasurements(null, null, null, null, 0, true);
                default -> new CvDtos.CvMeasurements(null, null, null, null, null, null);
            };
            return new CvDtos.CvMeasureResult(imageRef, measurements);
        }
    }

    static class StubVlmClient implements VlmClient {
        private final ObjectMapper objectMapper;

        StubVlmClient(ObjectMapper objectMapper) {
            this.objectMapper = objectMapper;
        }

        @Override
        public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
            JsonNode output = switch (request.promptVersion()) {
                case "passA@v0.1" -> objectMapper.valueToTree(Map.of(
                        "observations", List.of(
                                Map.of("feature", "边角线条", "description", "边角连接平顺", "visible", true, "image_region", List.of(10, 12, 48, 36)),
                                Map.of("feature", "表面反光", "description", "表面质感较均匀", "visible", true, "image_region", List.of(24, 18, 60, 42))),
                        "image_quality_note", ""));
                case "passB@v0.1" -> scoreOutput(String.valueOf(request.metadata().get("dimension")));
                case "passC@v0.1" -> objectMapper.valueToTree(Map.of("reviews", List.of(
                        Map.of("dimension", "D1", "supported", true, "missing_evidence", "", "action", "keep"),
                        Map.of("dimension", "D4", "supported", true, "missing_evidence", "", "action", "keep"))));
                case "challenger@v0.1" -> objectMapper.valueToTree(Map.of("challenges", List.of(
                        Map.of("dimension", "D1", "challenge", "证据充分", "evidence_strength", "strong", "suggest_downgrade", false, "suggested_score", 82))));
                case "authenticity@v0.1" -> objectMapper.valueToTree(request.userPrompt().contains("RENDER")
                        ? Map.of("verdict", "suspected_render", "confidence", "high", "reason", "render-like")
                        : Map.of("verdict", "real", "confidence", "high", "reason", "onsite"));
                default -> objectMapper.valueToTree(Map.of());
            };
            return new VlmDtos.VlmResponse(request.promptVersion(), request.model(), request.temperature(), output);
        }

        private JsonNode scoreOutput(String dimension) {
            Map<String, Integer> scores = Map.of(
                    "D1", 82,
                    "D2", 80,
                    "D3", 76,
                    "D4", 74,
                    "D5", 71,
                    "D6", 83,
                    "D7", 78,
                    "D8", 75,
                    "D9", 68);
            int score = scores.getOrDefault(dimension, 70);
            String tier = score >= 85 ? "优秀" : score >= 70 ? "良好" : score >= 50 ? "一般" : "差";
            return objectMapper.valueToTree(Map.of(
                    "dimension", dimension,
                    "status", "scored",
                    "score", score,
                    "matched_tier", tier,
                    "evidence_refs", List.of("边角线条"),
                    "abstain_reason", ""));
        }
    }
}

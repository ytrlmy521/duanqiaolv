package com.chuangjian.api;

import com.chuangjian.api.infra.AssessmentQueueClient;
import com.chuangjian.api.infra.QuotaReservationStore;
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
}

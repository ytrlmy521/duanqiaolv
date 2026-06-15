package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.service.SlotDetectionService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class SlotDetectionServiceTest {

    @Test
    void testProfileDetectsSlotFromObjectKeyFixture() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("test");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.DetectionResult result = service.detect("upload/as_123/overall-corner.jpg");

        assertThat(result.slot()).isEqualTo("OVERALL");
        assertThat(result.confidence()).isGreaterThan(0.0d);
        assertThat(result.requiresUserConfirmation()).isFalse();
    }

    @Test
    void nonMockProfileDoesNotInferSlotFromFileName() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        SlotDetectionService service = new SlotDetectionService(environment);

        SlotDetectionService.DetectionResult result = service.detect("upload/as_123/overall.jpg");

        assertThat(result.slot()).isEqualTo("UNKNOWN");
        assertThat(result.confidence()).isEqualTo(0.0d);
        assertThat(result.requiresUserConfirmation()).isTrue();
    }
}

package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.service.ImageQualityService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class ImageQualityServiceTest {

    @Test
    void testProfileMapsBlurFixtureToRejectedCheck() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("test");
        ImageQualityService service = new ImageQualityService(environment);

        ImageQualityService.QualityResult result = service.evaluate("upload/as_123/overall_blur.jpg");

        assertThat(result.passed()).isFalse();
        assertThat(result.failedChecks()).containsExactly("BLURRY");
        assertThat(result.hint()).contains("清晰");
    }

    @Test
    void nonMockProfileReturnsUnverifiedHintWithoutNewEnum() {
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        ImageQualityService service = new ImageQualityService(environment);

        ImageQualityService.QualityResult result = service.evaluate("upload/as_123/overall.jpg");

        assertThat(result.passed()).isFalse();
        assertThat(result.failedChecks()).isEmpty();
        assertThat(result.hint()).contains("暂无法核验");
    }
}

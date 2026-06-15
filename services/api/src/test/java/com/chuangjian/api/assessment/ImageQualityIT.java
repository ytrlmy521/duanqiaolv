package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ImageQualityIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentImageMapper assessmentImageMapper;

    @Test
    void qualityCheckRejectsFixtureAndPersistsRejectedStatus() {
        HttpHeaders headers = anonymousHeaders();
        String assessmentId = createAssessment(headers);

        Map<?, ?> registered = http.exchange(
                "/assessments/" + assessmentId + "/images",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", assessmentId + "/overall_blur.jpg", "slot", "OVERALL"), headers),
                Map.class
        ).getBody();

        String imageId = String.valueOf(registered.get("image_id"));
        Map<?, ?> quality = http.exchange(
                "/images/" + imageId + "/quality-check",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();

        assertThat(quality.get("passed")).isEqualTo(false);
        assertThat(quality.get("failed_checks")).isEqualTo(java.util.List.of("BLURRY"));

        AssessmentImage image = assessmentImageMapper.selectById(imageId);
        assertThat(image.getQualityStatus()).isEqualTo("QUALITY_REJECTED");
    }

    private HttpHeaders anonymousHeaders() {
        Map<?, ?> anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));
        return headers;
    }

    private String createAssessment(HttpHeaders headers) {
        Map<?, ?> created = http.exchange(
                "/assessments",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers),
                Map.class
        ).getBody();
        return String.valueOf(created.get("assessment_id"));
    }
}

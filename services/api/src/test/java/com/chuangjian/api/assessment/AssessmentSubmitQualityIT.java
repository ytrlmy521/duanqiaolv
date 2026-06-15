package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentSubmitQualityIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void submitReturnsQualityRejectedWhenRequiredSlotFailsQualityGate() {
        HttpHeaders headers = anonymousHeaders();
        String assessmentId = createAssessment(headers);

        String overallImageId = register(headers, assessmentId, assessmentId + "/overall_blur.jpg", "OVERALL");
        String cornerImageId = register(headers, assessmentId, assessmentId + "/corner.jpg", "CORNER");
        String hardwareImageId = register(headers, assessmentId, assessmentId + "/hardware.jpg", "HARDWARE");

        for (String imageId : List.of(overallImageId, cornerImageId, hardwareImageId)) {
            http.exchange("/images/" + imageId + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        }

        ResponseEntity<Map> response = http.exchange(
                "/assessments/" + assessmentId + "/submit",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(response.getBody().get("code")).isEqualTo("QUALITY_REJECTED");
    }

    @Test
    void submitReturnsMinEvidenceWhenUnknownSlotIsNotSelectable() {
        HttpHeaders headers = anonymousHeaders();
        String assessmentId = createAssessment(headers);

        String unknownImageId = register(headers, assessmentId, assessmentId + "/random.jpg", null);
        String cornerImageId = register(headers, assessmentId, assessmentId + "/corner.jpg", "CORNER");
        String hardwareImageId = register(headers, assessmentId, assessmentId + "/hardware.jpg", "HARDWARE");

        for (String imageId : List.of(unknownImageId, cornerImageId, hardwareImageId)) {
            http.exchange("/images/" + imageId + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        }

        ResponseEntity<Map> response = http.exchange(
                "/assessments/" + assessmentId + "/submit",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(response.getBody().get("code")).isEqualTo("MIN_EVIDENCE_UNMET");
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

    private String register(HttpHeaders headers, String assessmentId, String objectKey, String slot) {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("object_key", objectKey);
        if (slot != null) {
            body.put("slot", slot);
        }
        Map<?, ?> registered = http.exchange(
                "/assessments/" + assessmentId + "/images",
                HttpMethod.POST,
                new HttpEntity<>(body, headers),
                Map.class
        ).getBody();
        return String.valueOf(registered.get("image_id"));
    }
}

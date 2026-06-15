package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentSubmitIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Test
    void createRegisterAndSubmitAssessment() {
        ResponseEntity<Map> anonymous = http.postForEntity("/auth/anonymous", null, Map.class);
        String accessToken = (String) anonymous.getBody().get("access_token");

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(accessToken);

        Map created = http.exchange(
                "/assessments",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", "客厅主窗"), headers),
                Map.class
        ).getBody();
        assertThat(created).isNotNull();
        String assessmentId = (String) created.get("assessment_id");

        Map upload = http.exchange(
                "/upload-credential?assessment_id=" + assessmentId + "&content_type=image/jpeg",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();
        assertThat(upload).isNotNull();

        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            Map registered = http.exchange(
                    "/assessments/" + assessmentId + "/images",
                    HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", assessmentId + "/" + slot + ".jpg", "slot", slot), headers),
                    Map.class
            ).getBody();
            assertThat(registered).isNotNull();
            http.exchange(
                    "/images/" + registered.get("image_id") + "/quality-check",
                    HttpMethod.POST,
                    new HttpEntity<>(headers),
                    Map.class
            );
        }

        Map submitted = http.exchange(
                "/assessments/" + assessmentId + "/submit",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();

        assertThat(submitted).isNotNull();
        assertThat(submitted.get("state")).isEqualTo("QUEUED");
    }
}

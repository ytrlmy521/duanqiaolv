package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.orchestration.AssessmentWorker;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class StatusReportIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker assessmentWorker;

    @Test
    void completedAssessmentCanReadReportAndResubmit() {
        Map anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));

        Map created = http.exchange(
                "/assessments",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers),
                Map.class
        ).getBody();
        String assessmentId = String.valueOf(created.get("assessment_id"));

        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            Map registered = http.exchange(
                    "/assessments/" + assessmentId + "/images",
                    HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", assessmentId + "/" + slot + ".jpg", "slot", slot), headers),
                    Map.class
            ).getBody();
            http.exchange("/images/" + registered.get("image_id") + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        }
        http.exchange("/assessments/" + assessmentId + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        Map me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        assessmentWorker.processOne(Map.of(
                "assessment_id", assessmentId,
                "owner_type", "device",
                "owner_id", String.valueOf(me.get("device_user_id"))
        ));

        Map report = http.exchange(
                "/assessments/" + assessmentId + "/report",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();
        assertThat(report).isNotNull();
        assertThat(report.get("report_type")).isEqualTo("full");

        Map resubmit = http.exchange(
                "/assessments/" + assessmentId + "/resubmit",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();
        assertThat(resubmit).isNotNull();
        assertThat(resubmit.get("charged")).isEqualTo(false);
    }
}

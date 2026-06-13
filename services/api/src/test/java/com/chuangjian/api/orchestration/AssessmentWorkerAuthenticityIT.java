package com.chuangjian.api.orchestration;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentWorkerAuthenticityIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker assessmentWorker;

    @Test
    void workerBlocksSuspiciousRenderAndReturnsUnauthenticReport() {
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
            http.exchange(
                    "/assessments/" + assessmentId + "/images",
                    HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", assessmentId + "/RENDER_" + slot + ".jpg", "slot", slot), headers),
                    Map.class
            );
        }
        http.exchange("/assessments/" + assessmentId + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        Map me = http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class).getBody();
        assessmentWorker.processOne(Map.of(
                "assessment_id", assessmentId,
                "owner_type", "device",
                "owner_id", String.valueOf(me.get("device_user_id"))
        ));

        Map status = http.exchange(
                "/assessments/" + assessmentId + "/status",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();
        assertThat(status.get("state")).isEqualTo("BLOCKED_AUTHENTICITY");
        assertThat(status.get("result_ready")).isEqualTo(true);

        Map report = http.exchange(
                "/assessments/" + assessmentId + "/report",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        ).getBody();
        assertThat(report.get("report_type")).isEqualTo("unauthentic");
        assertThat(report.get("dimensions")).isEqualTo(List.of());
    }
}

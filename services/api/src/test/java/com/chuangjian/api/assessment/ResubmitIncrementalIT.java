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

class ResubmitIncrementalIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentWorker assessmentWorker;

    private HttpHeaders headers;
    private String deviceUserId;

    private void auth() {
        Map anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));
        deviceUserId = String.valueOf(http.exchange("/me", HttpMethod.GET, new HttpEntity<>(headers), Map.class)
                .getBody().get("device_user_id"));
    }

    private void addImage(String assessmentId, String slot) {
        Map registered = http.exchange("/assessments/" + assessmentId + "/images", HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", assessmentId + "/" + slot + ".jpg", "slot", slot), headers), Map.class)
                .getBody();
        http.exchange("/images/" + registered.get("image_id") + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
    }

    private void runWorker(String assessmentId) {
        assessmentWorker.processOne(Map.of("assessment_id", assessmentId, "owner_type", "device", "owner_id", deviceUserId));
    }

    @Test
    void resubmitUnlocksNewDimensionAndFreezesPriorScores() {
        auth();
        Map created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers), Map.class).getBody();
        String assessmentId = String.valueOf(created.get("assessment_id"));
        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            addImage(assessmentId, slot);
        }

        http.exchange("/assessments/" + assessmentId + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        runWorker(assessmentId);
        Map firstReport = http.exchange("/assessments/" + assessmentId + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        int d4First = d4Median(firstReport);

        addImage(assessmentId, "SECTION");
        Map resubmit = http.exchange("/assessments/" + assessmentId + "/resubmit", HttpMethod.POST,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(unlockedDimensions(resubmit))
                .contains("D9_WALL_THICKNESS", "D9_THERMAL_BREAK");
        assertThat(resubmit.get("charged")).isEqualTo(false);
        assertThat(resubmit.get("state")).isEqualTo("QUEUED");

        runWorker(assessmentId);
        Map secondReport = http.exchange("/assessments/" + assessmentId + "/report", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(dimensionStatus(secondReport, "D9")).isEqualTo("scored");
        assertThat(d4Median(secondReport)).isEqualTo(d4First);
    }

    @SuppressWarnings("unchecked")
    private int d4Median(Map report) {
        return ((List<Map<String, Object>>) report.get("dimensions")).stream()
                .filter(item -> "D4".equals(item.get("dimension")))
                .map(item -> (Map<String, Object>) item.get("score_range"))
                .map(range -> (Integer) range.get("median"))
                .findFirst()
                .orElseThrow();
    }

    @SuppressWarnings("unchecked")
    private String dimensionStatus(Map report, String dimensionCode) {
        return ((List<Map<String, Object>>) report.get("dimensions")).stream()
                .filter(item -> dimensionCode.equals(item.get("dimension")))
                .map(item -> (String) item.get("status"))
                .findFirst()
                .orElseThrow();
    }

    @SuppressWarnings("unchecked")
    private List<String> unlockedDimensions(Map resubmit) {
        return (List<String>) resubmit.get("newly_unlocked_dimensions");
    }
}

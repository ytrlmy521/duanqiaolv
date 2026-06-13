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

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ReportShareIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private com.chuangjian.api.assessment.mapper.AssessmentMapper assessmentMapper;

    private HttpHeaders headers;

    private void login() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));
    }

    private String createAssessment() {
        login();
        return String.valueOf(http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", "窗"), headers), Map.class)
                .getBody().get("assessment_id"));
    }

    @Test
    void shareRequiresReadyReport() {
        String id = createAssessment();

        ResponseEntity<Map> response = http.exchange("/assessments/" + id + "/report:share",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody().get("code")).isEqualTo("NOT_FOUND");
    }

    @Test
    void shareReadyReportReturnsCredential() {
        String id = createAssessment();
        // 直接写入报告模拟评测完成
        var assessment = assessmentMapper.selectById(id);
        assessment.setReport("{\"report_type\":\"full\",\"overall\":{\"tier\":\"良好\"}}");
        assessment.setState("COMPLETED");
        assessmentMapper.updateById(assessment);

        ResponseEntity<Map> response = http.exchange("/assessments/" + id + "/report:share",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<?, ?> body = response.getBody();
        assertThat(String.valueOf(body.get("share_id"))).startsWith("sh_");
        assertThat(body.get("permission")).isEqualTo("public_readonly");
        assertThat(String.valueOf(body.get("share_url"))).contains(String.valueOf(body.get("share_id")));
        assertThat(body.get("expires_at")).isNotNull();
    }
}

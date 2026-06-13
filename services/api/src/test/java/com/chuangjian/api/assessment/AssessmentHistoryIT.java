package com.chuangjian.api.assessment;

import com.chuangjian.api.AbstractApiIT;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AssessmentHistoryIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders headers;

    @BeforeEach
    void login() {
        Map<?, ?> anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));
    }

    private String createAssessment(String label) {
        Map<?, ?> created = http.exchange(
                "/assessments",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", label), headers),
                Map.class
        ).getBody();
        return String.valueOf(created.get("assessment_id"));
    }

    @Test
    void listReturnsOwnedAssessmentsNewestFirst() {
        createAssessment("客厅主窗");
        createAssessment("次卧固定窗");

        ResponseEntity<Map> response = http.exchange(
                "/assessments",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        List<?> items = (List<?>) response.getBody().get("items");
        assertThat(items).hasSize(2);
        Map<?, ?> first = (Map<?, ?>) items.get(0);
        assertThat(first.get("label")).isEqualTo("次卧固定窗");
        assertThat(first.get("report_type")).isEqualTo("partial");
        assertThat(first.get("imgs")).isNotNull();
        assertThat(response.getBody().get("next_cursor")).isNull();
    }

    @Test
    void listPaginatesWithCursor() {
        for (int i = 0; i < 3; i++) {
            createAssessment("窗-" + i);
        }

        ResponseEntity<Map> firstPage = http.exchange(
                "/assessments?limit=2",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );
        List<?> firstItems = (List<?>) firstPage.getBody().get("items");
        assertThat(firstItems).hasSize(2);
        String cursor = String.valueOf(firstPage.getBody().get("next_cursor"));
        assertThat(cursor).isNotEqualTo("null");

        ResponseEntity<Map> secondPage = http.exchange(
                "/assessments?limit=2&cursor=" + cursor,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );
        List<?> secondItems = (List<?>) secondPage.getBody().get("items");
        assertThat(secondItems).hasSize(1);
        assertThat(secondPage.getBody().get("next_cursor")).isNull();
    }

    @Test
    void listFiltersByTier() {
        createAssessment("无报告窗");

        ResponseEntity<Map> response = http.exchange(
                "/assessments?tier=良好",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        List<?> items = (List<?>) response.getBody().get("items");
        assertThat(items).isEmpty();
    }

    @Test
    void listRejectsInvalidTier() {
        ResponseEntity<Map> response = http.exchange(
                "/assessments?tier=顶级",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("code")).isEqualTo("BAD_REQUEST");
    }

    @Test
    void listRejectsBlankTier() {
        ResponseEntity<Map> response = http.exchange(
                "/assessments?tier=",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("code")).isEqualTo("BAD_REQUEST");
    }

    @Test
    void listRejectsOutOfRangeLimit() {
        ResponseEntity<Map> tooSmall = http.exchange(
                "/assessments?limit=0",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );
        ResponseEntity<Map> tooLarge = http.exchange(
                "/assessments?limit=101",
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(tooSmall.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(tooSmall.getBody().get("code")).isEqualTo("BAD_REQUEST");
        assertThat(tooLarge.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(tooLarge.getBody().get("code")).isEqualTo("BAD_REQUEST");
    }

    @Test
    void listRejectsMalformedDecodedCursor() {
        String malformedCursor = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString("abc".getBytes(StandardCharsets.UTF_8));

        ResponseEntity<Map> response = http.exchange(
                "/assessments?cursor=" + malformedCursor,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody().get("code")).isEqualTo("BAD_REQUEST");
    }

    @Test
    void statsAggregatesTotalAndPendingReshoot() {
        createAssessment("窗A");
        createAssessment("窗B");

        ResponseEntity<Map> response = http.exchange("/assessments:stats", HttpMethod.GET,
                new HttpEntity<>(headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        Map<?, ?> body = response.getBody();
        assertThat(body.get("total")).isEqualTo(2);
        // 两条均无综合分 → avg_score 为 null，均为 partial → pending_reshoot=2
        assertThat(body.get("avg_score")).isNull();
        assertThat(body.get("pending_reshoot")).isEqualTo(2);
    }

    @Test
    void renameUpdatesLabel() {
        http.getRestTemplate().setRequestFactory(
                new org.springframework.http.client.HttpComponentsClientHttpRequestFactory());
        String id = createAssessment("旧名");

        ResponseEntity<Map> response = http.exchange("/assessments/" + id, HttpMethod.PATCH,
                new HttpEntity<>(Map.of("label", "新名"), headers), Map.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody().get("label")).isEqualTo("新名");

        Map<?, ?> reloaded = http.exchange("/assessments/" + id, HttpMethod.GET,
                new HttpEntity<>(headers), Map.class).getBody();
        assertThat(reloaded.get("label")).isEqualTo("新名");
    }

    @Test
    void renameForeignAssessmentIsForbidden() {
        http.getRestTemplate().setRequestFactory(
                new org.springframework.http.client.HttpComponentsClientHttpRequestFactory());
        String id = createAssessment("我的窗");

        Map<?, ?> other = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders otherHeaders = new HttpHeaders();
        otherHeaders.setBearerAuth(String.valueOf(other.get("access_token")));

        ResponseEntity<Map> response = http.exchange("/assessments/" + id, HttpMethod.PATCH,
                new HttpEntity<>(Map.of("label", "篡改"), otherHeaders), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }
}

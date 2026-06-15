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
import org.springframework.test.context.TestPropertySource;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@TestPropertySource(properties = {"ratelimit.submit-concurrent-max=1"})
class SubmitRateLimitIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    private HttpHeaders headers;

    private String createSubmittable() {
        Map<?, ?> created = http.exchange("/assessments", HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full"), headers), Map.class).getBody();
        String id = String.valueOf(created.get("assessment_id"));
        for (String slot : List.of("OVERALL", "CORNER", "HARDWARE")) {
            Map registered = http.exchange("/assessments/" + id + "/images", HttpMethod.POST,
                    new HttpEntity<>(Map.of("object_key", id + "/" + slot + ".jpg", "slot", slot), headers), Map.class).getBody();
            http.exchange("/images/" + registered.get("image_id") + "/quality-check", HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        }
        return id;
    }

    @Test
    void secondConcurrentSubmitRejected() {
        Map<?, ?> anon = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anon.get("access_token")));

        String first = createSubmittable();
        http.exchange("/assessments/" + first + "/submit", HttpMethod.POST, new HttpEntity<>(headers), Map.class);

        String second = createSubmittable();
        ResponseEntity<Map> response = http.exchange("/assessments/" + second + "/submit",
                HttpMethod.POST, new HttpEntity<>(headers), Map.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(response.getBody().get("code")).isEqualTo("CONCURRENT_LIMIT_EXCEEDED");
    }
}

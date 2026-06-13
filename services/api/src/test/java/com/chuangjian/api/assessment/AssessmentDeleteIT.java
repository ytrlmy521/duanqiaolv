package com.chuangjian.api.assessment;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.ReportShare;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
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

class AssessmentDeleteIT extends AbstractApiIT {

    @Autowired
    private TestRestTemplate http;

    @Autowired
    private AssessmentMapper assessmentMapper;

    @Autowired
    private AssessmentImageMapper assessmentImageMapper;

    @Autowired
    private ReportShareMapper reportShareMapper;

    @Test
    void deleteRemovesRecordImagesAndShares() {
        Map<?, ?> anonymous = http.postForEntity("/auth/anonymous", null, Map.class).getBody();
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(String.valueOf(anonymous.get("access_token")));

        String assessmentId = String.valueOf(http.exchange(
                "/assessments",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("mode", "full", "label", "窗"), headers),
                Map.class
        ).getBody().get("assessment_id"));
        http.exchange(
                "/assessments/" + assessmentId + "/images",
                HttpMethod.POST,
                new HttpEntity<>(Map.of("object_key", assessmentId + "/OVERALL.jpg", "slot", "OVERALL"), headers),
                Map.class
        );

        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setReport("{\"report_type\":\"full\",\"overall\":{\"tier\":\"良好\"}}");
        assessmentMapper.updateById(assessment);
        http.exchange(
                "/assessments/" + assessmentId + "/report:share",
                HttpMethod.POST,
                new HttpEntity<>(headers),
                Map.class
        );
        assertThat(reportShareMapper.selectList(new LambdaQueryWrapper<ReportShare>()
                .eq(ReportShare::getAssessmentId, assessmentId))).isNotEmpty();

        ResponseEntity<Void> response = http.exchange(
                "/assessments/" + assessmentId,
                HttpMethod.DELETE,
                new HttpEntity<>(headers),
                Void.class
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(assessmentMapper.selectById(assessmentId)).isNull();
        assertThat(assessmentImageMapper.countByAssessmentId(assessmentId)).isZero();
        assertThat(reportShareMapper.selectList(new LambdaQueryWrapper<ReportShare>()
                .eq(ReportShare::getAssessmentId, assessmentId))).isEmpty();

        ResponseEntity<Map> getResponse = http.exchange(
                "/assessments/" + assessmentId,
                HttpMethod.GET,
                new HttpEntity<>(headers),
                Map.class
        );
        assertThat(getResponse.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}

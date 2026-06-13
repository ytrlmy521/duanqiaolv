package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.service.ReportSummaryExtractor;
import com.chuangjian.api.assessment.service.ReportSummaryExtractor.Summary;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ReportSummaryExtractorTest {

    private final ReportSummaryExtractor extractor = new ReportSummaryExtractor(new ObjectMapper());

    @Test
    void fullReportYieldsTierAndScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"full","overall":{"tier":"良好","score_range":{"min":75,"median":79,"max":83}}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("full");
        assertThat(summary.tier()).isEqualTo("良好");
        assertThat(summary.score()).isEqualTo(79);
    }

    @Test
    void partialReportHasNoOverallScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"partial","overall":{}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void missingScoreRangeAlsoClearsTier() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"partial","overall":{"tier":"良好"}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void nullReportDefaultsToPartial() {
        Assessment assessment = new Assessment();
        assessment.setReport(null);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void invalidReportDefaultsToPartial() {
        Assessment assessment = new Assessment();
        assessment.setAssessmentId("assess-bad-json");
        assessment.setReport("{invalid json");
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("partial");
        assertThat(summary.tier()).isNull();
        assertThat(summary.score()).isNull();
    }

    @Test
    void unauthenticReportKeepsTypeWithoutScore() {
        Assessment assessment = new Assessment();
        assessment.setReport("""
                {"report_type":"unauthentic","overall":{}}
                """);
        Summary summary = extractor.extract(assessment);
        assertThat(summary.reportType()).isEqualTo("unauthentic");
        assertThat(summary.score()).isNull();
    }
}

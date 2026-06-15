package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.assessment.mapper.AssessmentArtifactMapper;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.assessment.service.AssessmentService;
import com.chuangjian.api.assessment.service.ImageQualityService;
import com.chuangjian.api.assessment.service.MissingSlotDeriver;
import com.chuangjian.api.assessment.service.SlotDetectionService;
import com.chuangjian.api.billing.config.RateLimitProperties;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.infra.AssessmentQueueClient;
import com.chuangjian.api.infra.OssStsService;
import com.chuangjian.api.infra.RateLimiter;
import com.chuangjian.api.quota.service.QuotaService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AssessmentServiceQualityStateTest {

    @Test
    void prodQualityCheckKeepsPendingAndSubmitFallsBackToMinEvidence() {
        AssessmentMapper assessmentMapper = mock(AssessmentMapper.class);
        AssessmentImageMapper assessmentImageMapper = mock(AssessmentImageMapper.class);
        AssessmentArtifactMapper artifactMapper = mock(AssessmentArtifactMapper.class);
        OssStsService ossStsService = mock(OssStsService.class);
        AssessmentQueueClient queueClient = mock(AssessmentQueueClient.class);
        QuotaService quotaService = mock(QuotaService.class);
        RateLimiter rateLimiter = mock(RateLimiter.class);
        MissingSlotDeriver missingSlotDeriver = mock(MissingSlotDeriver.class);

        RateLimitProperties rateLimitProperties = new RateLimitProperties();
        MockEnvironment environment = new MockEnvironment();
        environment.setActiveProfiles("prod");
        AssessmentService service = new AssessmentService(
                assessmentMapper,
                assessmentImageMapper,
                artifactMapper,
                ossStsService,
                queueClient,
                quotaService,
                new ObjectMapper(),
                rateLimiter,
                rateLimitProperties,
                missingSlotDeriver,
                new SlotDetectionService(environment),
                new ImageQualityService(environment)
        );

        Assessment assessment = new Assessment();
        assessment.setAssessmentId("as_prod");
        assessment.setOwnerType("device");
        assessment.setOwnerId("dev_1");
        assessment.setMode("full");
        assessment.setState("COLLECTING");
        when(assessmentMapper.selectById("as_prod")).thenReturn(assessment);

        AssessmentImage overall = image("img_overall", "OVERALL", "QUALITY_PENDING");
        overall.setObjectKey("upload/as_prod/overall.jpg");
        when(assessmentImageMapper.selectById("img_overall")).thenReturn(overall);

        Map<String, Object> quality = service.qualityCheck("img_overall");

        assertThat(quality.get("passed")).isEqualTo(false);
        assertThat(quality.get("failed_checks")).isEqualTo(List.of());
        verify(assessmentImageMapper).updateById(overall);
        assertThat(overall.getQualityStatus()).isEqualTo("QUALITY_PENDING");

        AssessmentImage corner = image("img_corner", "CORNER", "QUALITY_PASSED");
        AssessmentImage hardware = image("img_hardware", "HARDWARE", "QUALITY_PASSED");
        when(assessmentImageMapper.selectByAssessmentId("as_prod")).thenReturn(List.of(overall, corner, hardware));

        assertThatThrownBy(() -> service.submit(new AuthContext("device", "dev_1"), "as_prod"))
                .isInstanceOf(BusinessException.class)
                .extracting(exception -> ((BusinessException) exception).getErrorCode())
                .isEqualTo(ErrorCode.MIN_EVIDENCE_UNMET);
    }

    private AssessmentImage image(String imageId, String slot, String qualityStatus) {
        AssessmentImage image = new AssessmentImage();
        image.setImageId(imageId);
        image.setAssessmentId("as_prod");
        image.setSlot(slot);
        image.setQualityStatus(qualityStatus);
        image.setSelectedForMeasurement(true);
        image.setUploadStatus("UPLOADED");
        image.setDetectSlotStatus("SLOT_CONFIRMED");
        image.setObjectKey("upload/as_prod/" + slot.toLowerCase() + ".jpg");
        return image;
    }
}

package com.chuangjian.api.assessment.exception;

import com.chuangjian.api.common.ErrorCode;

import java.util.List;

public class QualityRejectedException extends RuntimeException {

    private final String assessmentId;
    private final List<String> blockedSlots;
    private final List<QualityRejectedDetail> details;

    public QualityRejectedException(String assessmentId, List<String> blockedSlots, List<QualityRejectedDetail> details) {
        super(ErrorCode.QUALITY_REJECTED.getMessage());
        this.assessmentId = assessmentId;
        this.blockedSlots = blockedSlots;
        this.details = details;
    }

    public String getAssessmentId() {
        return assessmentId;
    }

    public List<String> getBlockedSlots() {
        return blockedSlots;
    }

    public List<QualityRejectedDetail> getDetails() {
        return details;
    }

    public record QualityRejectedDetail(
            String imageId,
            String slot,
            List<String> failedChecks,
            String reshootHint,
            boolean canRetry
    ) {
    }
}
